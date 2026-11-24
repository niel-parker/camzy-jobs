"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var RazorpayService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.RazorpayService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const crypto = require("crypto");
const Razorpay = require('razorpay');
const subscription_plan_entity_1 = require("./entities/subscription-plan.entity");
const billing_transaction_entity_1 = require("./entities/billing-transaction.entity");
const tenant_subscription_entity_1 = require("./entities/tenant-subscription.entity");
const subscriptions_service_1 = require("./subscriptions.service");
let RazorpayService = RazorpayService_1 = class RazorpayService {
    constructor(planRepo, txnRepo, subRepo, subscriptionsService) {
        this.planRepo = planRepo;
        this.txnRepo = txnRepo;
        this.subRepo = subRepo;
        this.subscriptionsService = subscriptionsService;
        this.logger = new common_1.Logger(RazorpayService_1.name);
        this.keyId = process.env.RAZORPAY_KEY_ID || 'rzp_test_U2L0ePNOfvdsZr';
        this.keySecret = process.env.RAZORPAY_KEY_SECRET || '9lnR26ueXc4Hjzz4W77MePXZ';
        this.webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
        if (this.keyId && this.keySecret) {
            this.razorpayInstance = new Razorpay({
                key_id: this.keyId,
                key_secret: this.keySecret,
            });
            this.logger.log(`Razorpay SDK initialized with key: ${this.keyId}`);
        }
        else {
            this.logger.warn('Razorpay keys are not configured in environment.');
        }
    }
    getKeyId() {
        return this.keyId;
    }
    async createOrder(dto) {
        if (!this.razorpayInstance) {
            throw new Error('Razorpay client is not initialized. Please verify RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
        }
        let tenant;
        try {
            tenant = await this.subscriptionsService.resolveTenant(dto.tenantId);
        }
        catch {
            tenant = { id: dto.tenantId || '895c2926-0596-4115-a3e5-03a9d8fe042d', name: 'Company Account' };
        }
        let amountPaise = 0;
        let description = '';
        const notes = {
            tenantId: tenant.id,
            tenantName: tenant.name || 'Company',
        };
        if (dto.topupType) {
            notes.type = 'QUOTA_TOPUP';
            notes.topupType = dto.topupType;
            switch (dto.topupType) {
                case 'RESUME_50':
                    amountPaise = 2900;
                    description = '+50 Candidate Resume Downloads Pack';
                    break;
                case 'RESUME_150':
                    amountPaise = 6900;
                    description = '+150 Candidate Resume Downloads Pack';
                    break;
                case 'JOBS_5':
                    amountPaise = 4900;
                    description = '+5 Active Job Posting Slots';
                    break;
                case 'SEATS_2':
                    amountPaise = 3900;
                    description = '+2 Team Recruiter Seats Add-on';
                    break;
                default:
                    throw new common_1.BadRequestException(`Invalid topup type: ${dto.topupType}`);
            }
        }
        else {
            const planCodeOrId = dto.planCodeOrId || 'PRO';
            const billingCycle = dto.billingCycle || 'monthly';
            let plan = await this.planRepo.findOne({ where: { code: planCodeOrId } });
            if (!plan) {
                plan = await this.planRepo.findOne({ where: { id: planCodeOrId } });
            }
            if (!plan) {
                plan = await this.planRepo.findOne({ where: { isActive: true }, order: { priceMonthly: 'ASC' } });
            }
            if (!plan) {
                throw new common_1.NotFoundException(`Subscription plan ${planCodeOrId} not found`);
            }
            const priceMonthly = Number(plan.priceMonthly);
            const priceYearly = Number(plan.priceYearly || Math.round(priceMonthly * 0.8));
            amountPaise = billingCycle === 'yearly'
                ? Math.round(priceYearly * 12 * 100)
                : Math.round(priceMonthly * 100);
            description = `${plan.name} (${billingCycle === 'yearly' ? 'Annual Billing' : 'Monthly Billing'})`;
            notes.type = 'SUBSCRIPTION';
            notes.planId = plan.id;
            notes.planCode = plan.code;
            notes.billingCycle = billingCycle;
        }
        if (amountPaise < 100) {
            amountPaise = 100;
        }
        const receipt = `rcpt_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        try {
            const order = await this.razorpayInstance.orders.create({
                amount: amountPaise,
                currency: 'INR',
                receipt,
                notes,
            });
            this.logger.log(`Razorpay Order created: ${order.id} for amount ₹${amountPaise / 100}`);
            return {
                orderId: order.id,
                amount: order.amount,
                currency: order.currency || 'INR',
                keyId: this.keyId,
                name: 'Camzy Jobs',
                description,
                notes,
            };
        }
        catch (err) {
            this.logger.error(`Error creating Razorpay order: ${err?.message || err}`);
            throw new common_1.BadRequestException(err?.error?.description || err?.message || 'Failed to create Razorpay order');
        }
    }
    async verifyPayment(dto) {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = dto;
        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            throw new common_1.BadRequestException('Missing Razorpay verification parameters: order_id, payment_id, or signature');
        }
        const body = `${razorpay_order_id}|${razorpay_payment_id}`;
        const expectedSignature = crypto
            .createHmac('sha256', this.keySecret)
            .update(body.toString())
            .digest('hex');
        const isSignatureValid = expectedSignature === razorpay_signature;
        if (!isSignatureValid) {
            this.logger.error(`Razorpay signature verification failed for Order: ${razorpay_order_id}, Payment: ${razorpay_payment_id}`);
            throw new common_1.BadRequestException('Invalid payment signature. Verification failed.');
        }
        this.logger.log(`Razorpay signature verified successfully for Payment: ${razorpay_payment_id}`);
        const paymentLabel = `Razorpay (${razorpay_payment_id})`;
        const existingTxn = await this.txnRepo.findOne({
            where: { paymentMethod: paymentLabel },
        });
        if (existingTxn) {
            const currentSub = await this.subscriptionsService.getCurrentSubscription(existingTxn.tenantId);
            return {
                success: true,
                alreadyFulfilled: true,
                message: 'Payment already verified and subscription is active.',
                transaction: existingTxn,
                subscription: currentSub,
            };
        }
        let notes = {};
        try {
            const order = await this.razorpayInstance.orders.fetch(razorpay_order_id);
            notes = order?.notes || {};
        }
        catch (err) {
            this.logger.warn(`Could not fetch Razorpay order notes: ${err}`);
        }
        const tenantId = dto.tenantId || notes.tenantId || '895c2926-0596-4115-a3e5-03a9d8fe042d';
        const type = notes.type || (dto.topupType ? 'QUOTA_TOPUP' : 'SUBSCRIPTION');
        if (type === 'QUOTA_TOPUP') {
            const topupType = dto.topupType || notes.topupType || 'RESUME_50';
            const result = await this.subscriptionsService.purchaseTopup(tenantId, topupType, paymentLabel);
            return {
                success: true,
                message: 'Razorpay payment verified & quota top-up added successfully!',
                transaction: result.transaction,
                subscription: result.subscription,
            };
        }
        else {
            const planCodeOrId = dto.planCodeOrId || notes.planCode || notes.planId || 'PRO';
            const billingCycle = (dto.billingCycle || notes.billingCycle || 'monthly');
            const result = await this.subscriptionsService.upgradePlan(tenantId, planCodeOrId, billingCycle, paymentLabel);
            return {
                success: true,
                message: 'Razorpay payment verified & subscription plan activated successfully!',
                transaction: result.transaction,
                subscription: result.subscription,
            };
        }
    }
    async handleWebhook(body, signature) {
        if (this.webhookSecret && signature) {
            const expected = crypto
                .createHmac('sha256', this.webhookSecret)
                .update(JSON.stringify(body))
                .digest('hex');
            if (expected !== signature) {
                throw new common_1.BadRequestException('Invalid webhook signature');
            }
        }
        const event = body?.event;
        this.logger.log(`Received Razorpay Webhook Event: ${event}`);
        if (event === 'order.paid' || event === 'payment.captured') {
            const payment = body?.payload?.payment?.entity;
            const order = body?.payload?.order?.entity;
            if (order?.id && payment?.id) {
                try {
                    await this.verifyPayment({
                        razorpay_order_id: order.id,
                        razorpay_payment_id: payment.id,
                        razorpay_signature: '',
                        tenantId: order.notes?.tenantId,
                        planCodeOrId: order.notes?.planCode || order.notes?.planId,
                        billingCycle: order.notes?.billingCycle,
                        topupType: order.notes?.topupType,
                    });
                }
                catch (err) {
                    this.logger.error(`Webhook fulfillment error: ${err.message}`);
                }
            }
        }
        return { status: 'ok' };
    }
};
exports.RazorpayService = RazorpayService;
exports.RazorpayService = RazorpayService = RazorpayService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(subscription_plan_entity_1.SubscriptionPlan)),
    __param(1, (0, typeorm_1.InjectRepository)(billing_transaction_entity_1.BillingTransaction)),
    __param(2, (0, typeorm_1.InjectRepository)(tenant_subscription_entity_1.TenantSubscription)),
    __param(3, (0, common_1.Inject)((0, common_1.forwardRef)(() => subscriptions_service_1.SubscriptionsService))),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        subscriptions_service_1.SubscriptionsService])
], RazorpayService);
//# sourceMappingURL=razorpay.service.js.map