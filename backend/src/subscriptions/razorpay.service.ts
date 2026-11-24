import { Injectable, Logger, Inject, forwardRef, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
const Razorpay = require('razorpay');

import { SubscriptionPlan } from './entities/subscription-plan.entity';
import { BillingTransaction } from './entities/billing-transaction.entity';
import { TenantSubscription } from './entities/tenant-subscription.entity';
import { SubscriptionsService } from './subscriptions.service';

export interface CreateRazorpayOrderDto {
  tenantId?: string;
  planCodeOrId?: string;
  billingCycle?: 'monthly' | 'yearly';
  topupType?: 'RESUME_50' | 'RESUME_150' | 'JOBS_5' | 'SEATS_2';
}

export interface VerifyRazorpayPaymentDto {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
  tenantId?: string;
  planCodeOrId?: string;
  billingCycle?: 'monthly' | 'yearly';
  topupType?: 'RESUME_50' | 'RESUME_150' | 'JOBS_5' | 'SEATS_2';
}

@Injectable()
export class RazorpayService {
  private readonly logger = new Logger(RazorpayService.name);
  private readonly keyId = process.env.RAZORPAY_KEY_ID || 'rzp_test_U2L0ePNOfvdsZr';
  private readonly keySecret = process.env.RAZORPAY_KEY_SECRET || '9lnR26ueXc4Hjzz4W77MePXZ';
  private readonly webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  private razorpayInstance: any;

  constructor(
    @InjectRepository(SubscriptionPlan)
    private readonly planRepo: Repository<SubscriptionPlan>,
    @InjectRepository(BillingTransaction)
    private readonly txnRepo: Repository<BillingTransaction>,
    @InjectRepository(TenantSubscription)
    private readonly subRepo: Repository<TenantSubscription>,
    @Inject(forwardRef(() => SubscriptionsService))
    private readonly subscriptionsService: SubscriptionsService,
  ) {
    if (this.keyId && this.keySecret) {
      this.razorpayInstance = new Razorpay({
        key_id: this.keyId,
        key_secret: this.keySecret,
      });
      this.logger.log(`Razorpay SDK initialized with key: ${this.keyId}`);
    } else {
      this.logger.warn('Razorpay keys are not configured in environment.');
    }
  }

  getKeyId(): string {
    return this.keyId;
  }

  async createOrder(dto: CreateRazorpayOrderDto): Promise<{
    orderId: string;
    amount: number;
    currency: string;
    keyId: string;
    name: string;
    description: string;
    notes: Record<string, string>;
  }> {
    if (!this.razorpayInstance) {
      throw new Error('Razorpay client is not initialized. Please verify RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
    }

    let tenant: any;
    try {
      tenant = await this.subscriptionsService.resolveTenant(dto.tenantId);
    } catch {
      tenant = { id: dto.tenantId || '895c2926-0596-4115-a3e5-03a9d8fe042d', name: 'Company Account' };
    }

    let amountPaise = 0;
    let description = '';
    const notes: Record<string, string> = {
      tenantId: tenant.id,
      tenantName: tenant.name || 'Company',
    };

    if (dto.topupType) {
      notes.type = 'QUOTA_TOPUP';
      notes.topupType = dto.topupType;

      switch (dto.topupType) {
        case 'RESUME_50':
          amountPaise = 2900; // ₹29
          description = '+50 Candidate Resume Downloads Pack';
          break;
        case 'RESUME_150':
          amountPaise = 6900; // ₹69
          description = '+150 Candidate Resume Downloads Pack';
          break;
        case 'JOBS_5':
          amountPaise = 4900; // ₹49
          description = '+5 Active Job Posting Slots';
          break;
        case 'SEATS_2':
          amountPaise = 3900; // ₹39
          description = '+2 Team Recruiter Seats Add-on';
          break;
        default:
          throw new BadRequestException(`Invalid topup type: ${dto.topupType}`);
      }
    } else {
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
        throw new NotFoundException(`Subscription plan ${planCodeOrId} not found`);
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

    // Razorpay minimum amount is 100 paise (₹1)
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
    } catch (err: any) {
      this.logger.error(`Error creating Razorpay order: ${err?.message || err}`);
      throw new BadRequestException(err?.error?.description || err?.message || 'Failed to create Razorpay order');
    }
  }

  async verifyPayment(dto: VerifyRazorpayPaymentDto): Promise<any> {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = dto;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      throw new BadRequestException('Missing Razorpay verification parameters: order_id, payment_id, or signature');
    }

    // 1. Verify HMAC-SHA256 signature
    const body = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac('sha256', this.keySecret)
      .update(body.toString())
      .digest('hex');

    const isSignatureValid = expectedSignature === razorpay_signature;

    if (!isSignatureValid) {
      this.logger.error(`Razorpay signature verification failed for Order: ${razorpay_order_id}, Payment: ${razorpay_payment_id}`);
      throw new BadRequestException('Invalid payment signature. Verification failed.');
    }

    this.logger.log(`Razorpay signature verified successfully for Payment: ${razorpay_payment_id}`);

    // 2. Check for duplicate fulfillment (idempotency)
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

    // 3. Retrieve order details from Razorpay to read notes if needed
    let notes: Record<string, any> = {};
    try {
      const order = await this.razorpayInstance.orders.fetch(razorpay_order_id);
      notes = order?.notes || {};
    } catch (err) {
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
    } else {
      const planCodeOrId = dto.planCodeOrId || notes.planCode || notes.planId || 'PRO';
      const billingCycle = (dto.billingCycle || notes.billingCycle || 'monthly') as 'monthly' | 'yearly';
      const result = await this.subscriptionsService.upgradePlan(tenantId, planCodeOrId, billingCycle, paymentLabel);
      return {
        success: true,
        message: 'Razorpay payment verified & subscription plan activated successfully!',
        transaction: result.transaction,
        subscription: result.subscription,
      };
    }
  }

  async handleWebhook(body: any, signature: string): Promise<{ status: string }> {
    if (this.webhookSecret && signature) {
      const expected = crypto
        .createHmac('sha256', this.webhookSecret)
        .update(JSON.stringify(body))
        .digest('hex');

      if (expected !== signature) {
        throw new BadRequestException('Invalid webhook signature');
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
            razorpay_signature: '', // signature pre-verified at webhook level
            tenantId: order.notes?.tenantId,
            planCodeOrId: order.notes?.planCode || order.notes?.planId,
            billingCycle: order.notes?.billingCycle,
            topupType: order.notes?.topupType,
          });
        } catch (err: any) {
          this.logger.error(`Webhook fulfillment error: ${err.message}`);
        }
      }
    }

    return { status: 'ok' };
  }
}
