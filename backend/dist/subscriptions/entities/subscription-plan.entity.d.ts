import { TenantSubscription } from './tenant-subscription.entity';
export declare enum PlanCode {
    FREE = "FREE",
    GROWTH = "GROWTH",
    PRO = "PRO",
    ENTERPRISE = "ENTERPRISE"
}
export declare class SubscriptionPlan {
    id: string;
    name: string;
    code: string;
    planType: 'PLAN' | 'ADDON';
    priceMonthly: number;
    priceYearly: number;
    maxActiveJobs: number;
    maxResumeDownloads: number;
    maxFeaturedJobs: number;
    maxTeamSeats: number;
    maxCandidateInvites: number;
    isActive: boolean;
    features: string[];
    subscriptions: TenantSubscription[];
    createdAt: Date;
}
