"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const auth_controller_1 = require("./auth.controller");
const auth_service_1 = require("./auth.service");
const user_entity_1 = require("../users/entities/user.entity");
const tenant_entity_1 = require("../tenants/entities/tenant.entity");
const candidate_entity_1 = require("../candidates/entities/candidate.entity");
const tenant_subscription_entity_1 = require("../subscriptions/entities/tenant-subscription.entity");
const subscription_plan_entity_1 = require("../subscriptions/entities/subscription-plan.entity");
const restricted_domain_entity_1 = require("../admin/entities/restricted-domain.entity");
const login_activity_entity_1 = require("../admin/entities/login-activity.entity");
const demo_request_entity_1 = require("../admin/entities/demo-request.entity");
const mail_module_1 = require("../mail/mail.module");
const sms_module_1 = require("../sms/sms.module");
let AuthModule = class AuthModule {
};
exports.AuthModule = AuthModule;
exports.AuthModule = AuthModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([user_entity_1.User, tenant_entity_1.Tenant, candidate_entity_1.Candidate, tenant_subscription_entity_1.TenantSubscription, subscription_plan_entity_1.SubscriptionPlan, restricted_domain_entity_1.RestrictedDomain, login_activity_entity_1.LoginActivity, demo_request_entity_1.DemoRequest]),
            mail_module_1.MailModule,
            sms_module_1.SmsModule,
        ],
        controllers: [auth_controller_1.AuthController],
        providers: [auth_service_1.AuthService],
        exports: [auth_service_1.AuthService],
    })
], AuthModule);
//# sourceMappingURL=auth.module.js.map