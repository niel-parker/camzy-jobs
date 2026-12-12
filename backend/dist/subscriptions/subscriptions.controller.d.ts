import { SubscriptionsService } from './subscriptions.service';
import { RazorpayService, CreateRazorpayOrderDto, VerifyRazorpayPaymentDto } from './razorpay.service';
export declare class SubscriptionsController {
    private readonly subscriptionsService;
    private readonly razorpayService;
    constructor(subscriptionsService: SubscriptionsService, razorpayService: RazorpayService);
    findAllPlans(): Promise<import("./entities/subscription-plan.entity").SubscriptionPlan[]>;
    findAllAddons(): Promise<import("./entities/subscription-plan.entity").SubscriptionPlan[]>;
    getCurrentSubscription(tenantId?: string): Promise<{
        id: string;
        tenantId: string;
        tenantName: string;
        status: import("./entities/tenant-subscription.entity").SubscriptionStatus;
        isTrial: boolean;
        isExpired: boolean;
        daysRemaining: number;
        isNearExpiry: boolean;
        currentPeriodStart: Date;
        currentPeriodEnd: Date;
        unlockedCandidates: {
            candidateId: string;
            unlockedAt: Date;
            expiresAt: Date;
        }[];
        plan: {
            id: string;
            name: string;
            code: string;
            priceMonthly: number;
            priceYearly: number;
            maxActiveJobs: number;
            maxResumeDownloads: number;
            maxTeamSeats: number;
            maxCandidateInvites: number;
            maxFeaturedJobs: number;
            features: string[];
        };
        quotas: {
            activeJobs: {
                used: number;
                limit: number;
                remaining: number;
                percentUsed: number;
            };
            resumeDownloads: {
                used: number;
                limit: number;
                remaining: number;
                percentUsed: number;
            };
            teamSeats: {
                used: number;
                limit: number;
                remaining: number;
                percentUsed: number;
            };
            candidateInvites: {
                used: number;
                limit: number;
                remaining: number;
                percentUsed: number;
            };
            featuredJobs: {
                used: number;
                limit: number;
                remaining: number;
                activeConcurrentCount: number;
                maxConcurrentAllowed: number;
                percentUsed: number;
            };
        };
    }>;
    getTransactions(tenantId?: string): Promise<import("./entities/billing-transaction.entity").BillingTransaction[]>;
    upgradePlan(body: {
        tenantId?: string;
        planCode: string;
        billingCycle?: 'monthly' | 'yearly';
        paymentMethod?: string;
    }): Promise<{
        success: boolean;
        message: string;
        subscription: {
            id: string;
            tenantId: string;
            tenantName: string;
            status: import("./entities/tenant-subscription.entity").SubscriptionStatus;
            isTrial: boolean;
            isExpired: boolean;
            daysRemaining: number;
            isNearExpiry: boolean;
            currentPeriodStart: Date;
            currentPeriodEnd: Date;
            unlockedCandidates: {
                candidateId: string;
                unlockedAt: Date;
                expiresAt: Date;
            }[];
            plan: {
                id: string;
                name: string;
                code: string;
                priceMonthly: number;
                priceYearly: number;
                maxActiveJobs: number;
                maxResumeDownloads: number;
                maxTeamSeats: number;
                maxCandidateInvites: number;
                maxFeaturedJobs: number;
                features: string[];
            };
            quotas: {
                activeJobs: {
                    used: number;
                    limit: number;
                    remaining: number;
                    percentUsed: number;
                };
                resumeDownloads: {
                    used: number;
                    limit: number;
                    remaining: number;
                    percentUsed: number;
                };
                teamSeats: {
                    used: number;
                    limit: number;
                    remaining: number;
                    percentUsed: number;
                };
                candidateInvites: {
                    used: number;
                    limit: number;
                    remaining: number;
                    percentUsed: number;
                };
                featuredJobs: {
                    used: number;
                    limit: number;
                    remaining: number;
                    activeConcurrentCount: number;
                    maxConcurrentAllowed: number;
                    percentUsed: number;
                };
            };
        };
        transaction: {
            invoiceNumber: string;
            tenantId: string;
            tenantName: string;
            description: string;
            amount: number;
            currency: string;
            type: import("./entities/billing-transaction.entity").TransactionType.SUBSCRIPTION;
            status: import("./entities/billing-transaction.entity").TransactionStatus.PAID;
            paymentMethod: string;
            planCode: string;
            quotaDetails: {
                activeJobs: number;
                resumeDownloads: number;
                teamSeats: number;
                candidateInvites: number;
                featuredJobs: number;
            };
            periodStart: Date;
            periodEnd: Date;
        } & import("./entities/billing-transaction.entity").BillingTransaction;
    }>;
    purchaseTopup(body: {
        tenantId?: string;
        topupType: string;
        paymentMethod?: string;
    }): Promise<{
        success: boolean;
        message: string;
        transaction: {
            invoiceNumber: string;
            tenantId: string;
            tenantName: string;
            description: string;
            amount: number;
            currency: string;
            type: import("./entities/billing-transaction.entity").TransactionType.QUOTA_TOPUP | import("./entities/billing-transaction.entity").TransactionType.SEAT_ADDON;
            status: import("./entities/billing-transaction.entity").TransactionStatus.PAID;
            paymentMethod: string;
            planCode: string;
            quotaDetails: {
                activeJobs: number;
                resumeDownloads: number;
                teamSeats: number;
                candidateInvites: number;
                featuredJobs: number;
            };
            periodStart: Date;
            periodEnd: Date;
        } & import("./entities/billing-transaction.entity").BillingTransaction;
        subscription: {
            id: string;
            tenantId: string;
            tenantName: string;
            status: import("./entities/tenant-subscription.entity").SubscriptionStatus;
            isTrial: boolean;
            isExpired: boolean;
            daysRemaining: number;
            isNearExpiry: boolean;
            currentPeriodStart: Date;
            currentPeriodEnd: Date;
            unlockedCandidates: {
                candidateId: string;
                unlockedAt: Date;
                expiresAt: Date;
            }[];
            plan: {
                id: string;
                name: string;
                code: string;
                priceMonthly: number;
                priceYearly: number;
                maxActiveJobs: number;
                maxResumeDownloads: number;
                maxTeamSeats: number;
                maxCandidateInvites: number;
                maxFeaturedJobs: number;
                features: string[];
            };
            quotas: {
                activeJobs: {
                    used: number;
                    limit: number;
                    remaining: number;
                    percentUsed: number;
                };
                resumeDownloads: {
                    used: number;
                    limit: number;
                    remaining: number;
                    percentUsed: number;
                };
                teamSeats: {
                    used: number;
                    limit: number;
                    remaining: number;
                    percentUsed: number;
                };
                candidateInvites: {
                    used: number;
                    limit: number;
                    remaining: number;
                    percentUsed: number;
                };
                featuredJobs: {
                    used: number;
                    limit: number;
                    remaining: number;
                    activeConcurrentCount: number;
                    maxConcurrentAllowed: number;
                    percentUsed: number;
                };
            };
        };
    }>;
    getUnlockedCandidates(tenantId?: string): Promise<{
        candidateId: string;
        unlockedAt: Date;
        expiresAt: Date;
        actionType: string;
        daysRemaining: number;
    }[]>;
    trackResumeDownload(body: {
        tenantId?: string;
        candidateId?: string;
        userId?: string;
        actionType?: string;
    }): Promise<{
        success: boolean;
        quotaExceeded: boolean;
        alreadyUnlocked: boolean;
        deducted: boolean;
        candidateId: string;
        unlockedAt: Date;
        expiresAt: Date;
        daysRemaining: number;
        unlockedDays: number;
        used: number;
        limit: number;
        remaining: number;
        message: string;
    } | {
        success: boolean;
        quotaExceeded: boolean;
        alreadyUnlocked: boolean;
        deducted: boolean;
        used: number;
        limit: number;
        remaining: number;
        message: string;
        candidateId?: undefined;
        unlockedAt?: undefined;
        expiresAt?: undefined;
        daysRemaining?: undefined;
        unlockedDays?: undefined;
    }>;
    createRazorpayOrder(body: CreateRazorpayOrderDto): Promise<{
        orderId: string;
        amount: number;
        currency: string;
        keyId: string;
        name: string;
        description: string;
        notes: Record<string, string>;
    }>;
    verifyRazorpayPayment(body: VerifyRazorpayPaymentDto): Promise<any>;
    handleRazorpayWebhook(body: any, signature: string): Promise<{
        status: string;
    }>;
}
