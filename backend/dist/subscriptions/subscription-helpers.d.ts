import { Repository } from 'typeorm';
import { SubscriptionPlan } from './entities/subscription-plan.entity';
export declare function isTrialOrFreePlan(plan?: {
    code?: string | null;
    priceMonthly?: number | string | null;
    name?: string | null;
} | null): boolean;
export declare function resolveDefaultTrialPlan(planRepo: Repository<SubscriptionPlan>): Promise<SubscriptionPlan | null>;
export declare function resolvePlanForRegistration(planRepo: Repository<SubscriptionPlan>, selectedPlan?: string): Promise<SubscriptionPlan | null>;
