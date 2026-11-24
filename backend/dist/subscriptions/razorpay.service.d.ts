import { Repository } from 'typeorm';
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
export declare class RazorpayService {
    private readonly planRepo;
    private readonly txnRepo;
    private readonly subRepo;
    private readonly subscriptionsService;
    private readonly logger;
    private readonly keyId;
    private readonly keySecret;
    private readonly webhookSecret;
    private razorpayInstance;
    constructor(planRepo: Repository<SubscriptionPlan>, txnRepo: Repository<BillingTransaction>, subRepo: Repository<TenantSubscription>, subscriptionsService: SubscriptionsService);
    getKeyId(): string;
    createOrder(dto: CreateRazorpayOrderDto): Promise<{
        orderId: string;
        amount: number;
        currency: string;
        keyId: string;
        name: string;
        description: string;
        notes: Record<string, string>;
    }>;
    verifyPayment(dto: VerifyRazorpayPaymentDto): Promise<any>;
    handleWebhook(body: any, signature: string): Promise<{
        status: string;
    }>;
}
