import { Repository } from 'typeorm';
import { SubscriptionPlan } from './entities/subscription-plan.entity';
import { TenantSubscription, SubscriptionStatus } from './entities/tenant-subscription.entity';
import { BillingTransaction, TransactionType, TransactionStatus } from './entities/billing-transaction.entity';
import { CandidateProfileUnlock } from './entities/candidate-profile-unlock.entity';
import { Tenant } from '../tenants/entities/tenant.entity';
import { JobPosting } from '../jobs/entities/job-posting.entity';
import { User } from '../users/entities/user.entity';
export interface AddonPackDefinition {
    id: string;
    code: string;
    name: string;
    priceMonthly: number;
    maxActiveJobs: number;
    maxResumeDownloads: number;
    maxTeamSeats: number;
    maxCandidateInvites: number;
    maxFeaturedJobs: number;
    features: string[];
    planType: 'ADDON';
}
export declare const DEFAULT_ADDON_PACKS: Omit<AddonPackDefinition, 'id'>[];
export declare class SubscriptionsService {
    private readonly planRepo;
    private readonly subRepo;
    private readonly txnRepo;
    private readonly unlockRepo;
    private readonly tenantRepo;
    private readonly jobRepo;
    private readonly userRepo;
    constructor(planRepo: Repository<SubscriptionPlan>, subRepo: Repository<TenantSubscription>, txnRepo: Repository<BillingTransaction>, unlockRepo: Repository<CandidateProfileUnlock>, tenantRepo: Repository<Tenant>, jobRepo: Repository<JobPosting>, userRepo: Repository<User>);
    private readonly PROFILE_UNLOCK_DAYS;
    findAllPlans(): Promise<SubscriptionPlan[]>;
    findAllAddons(): Promise<SubscriptionPlan[]>;
    resolveAddonPack(addonIdentifier: string): Promise<AddonPackDefinition>;
    resolveTenant(tenantIdOrSlug?: string): Promise<Tenant>;
    getCurrentSubscription(tenantIdOrSlug?: string): Promise<{
        id: string;
        tenantId: string;
        tenantName: string;
        status: SubscriptionStatus;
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
    getTransactions(tenantIdOrSlug?: string): Promise<BillingTransaction[]>;
    private ensureTenantSubscription;
    getUnlockedCandidates(tenantIdOrSlug?: string): Promise<{
        candidateId: string;
        unlockedAt: Date;
        expiresAt: Date;
        actionType: string;
        daysRemaining: number;
    }[]>;
    trackResumeDownload(tenantIdOrSlug?: string, candidateId?: string, unlockedByUserId?: string, actionType?: string): Promise<{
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
    checkCandidateInviteQuota(tenantIdOrSlug?: string, requestedCount?: number): Promise<{
        allowed: boolean;
        tenantId: string;
        used: number;
        limit: number;
        remaining: number;
        requestedCount: number;
    }>;
    recordCandidateInvitesUsed(tenantIdOrSlug?: string, sentCount?: number): Promise<{
        tenantId: string;
        used: number;
        limit: number;
        remaining: number;
    }>;
    upgradePlan(tenantIdOrSlug: string, planCodeOrId: string, billingCycle?: 'monthly' | 'yearly', paymentMethod?: string): Promise<{
        success: boolean;
        message: string;
        subscription: {
            id: string;
            tenantId: string;
            tenantName: string;
            status: SubscriptionStatus;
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
            type: TransactionType.SUBSCRIPTION;
            status: TransactionStatus.PAID;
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
        } & BillingTransaction;
    }>;
    purchaseTopup(tenantIdOrSlug: string, topupType: string, paymentMethod?: string): Promise<{
        success: boolean;
        message: string;
        transaction: {
            invoiceNumber: string;
            tenantId: string;
            tenantName: string;
            description: string;
            amount: number;
            currency: string;
            type: TransactionType.QUOTA_TOPUP | TransactionType.SEAT_ADDON;
            status: TransactionStatus.PAID;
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
        } & BillingTransaction;
        subscription: {
            id: string;
            tenantId: string;
            tenantName: string;
            status: SubscriptionStatus;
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
}
