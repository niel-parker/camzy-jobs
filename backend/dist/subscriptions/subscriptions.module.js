"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SubscriptionsModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const subscriptions_controller_1 = require("./subscriptions.controller");
const subscriptions_service_1 = require("./subscriptions.service");
const razorpay_service_1 = require("./razorpay.service");
const subscription_plan_entity_1 = require("./entities/subscription-plan.entity");
const tenant_subscription_entity_1 = require("./entities/tenant-subscription.entity");
const billing_transaction_entity_1 = require("./entities/billing-transaction.entity");
const candidate_profile_unlock_entity_1 = require("./entities/candidate-profile-unlock.entity");
const tenant_entity_1 = require("../tenants/entities/tenant.entity");
const job_posting_entity_1 = require("../jobs/entities/job-posting.entity");
const user_entity_1 = require("../users/entities/user.entity");
let SubscriptionsModule = class SubscriptionsModule {
};
exports.SubscriptionsModule = SubscriptionsModule;
exports.SubscriptionsModule = SubscriptionsModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([
                subscription_plan_entity_1.SubscriptionPlan,
                tenant_subscription_entity_1.TenantSubscription,
                billing_transaction_entity_1.BillingTransaction,
                candidate_profile_unlock_entity_1.CandidateProfileUnlock,
                tenant_entity_1.Tenant,
                job_posting_entity_1.JobPosting,
                user_entity_1.User,
            ]),
        ],
        controllers: [subscriptions_controller_1.SubscriptionsController],
        providers: [subscriptions_service_1.SubscriptionsService, razorpay_service_1.RazorpayService],
        exports: [subscriptions_service_1.SubscriptionsService, razorpay_service_1.RazorpayService],
    })
], SubscriptionsModule);
//# sourceMappingURL=subscriptions.module.js.map