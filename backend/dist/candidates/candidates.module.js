"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CandidatesModule = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const candidates_controller_1 = require("./candidates.controller");
const candidates_service_1 = require("./candidates.service");
const candidate_entity_1 = require("./entities/candidate.entity");
const user_entity_1 = require("../users/entities/user.entity");
const job_posting_entity_1 = require("../jobs/entities/job-posting.entity");
const tenant_entity_1 = require("../tenants/entities/tenant.entity");
const job_application_entity_1 = require("../applications/entities/job-application.entity");
const tenant_subscription_entity_1 = require("../subscriptions/entities/tenant-subscription.entity");
const mail_module_1 = require("../mail/mail.module");
const subscriptions_module_1 = require("../subscriptions/subscriptions.module");
const auth_module_1 = require("../auth/auth.module");
let CandidatesModule = class CandidatesModule {
};
exports.CandidatesModule = CandidatesModule;
exports.CandidatesModule = CandidatesModule = __decorate([
    (0, common_1.Module)({
        imports: [
            typeorm_1.TypeOrmModule.forFeature([candidate_entity_1.Candidate, user_entity_1.User, job_posting_entity_1.JobPosting, tenant_entity_1.Tenant, job_application_entity_1.JobApplication, tenant_subscription_entity_1.TenantSubscription]),
            mail_module_1.MailModule,
            subscriptions_module_1.SubscriptionsModule,
            auth_module_1.AuthModule,
        ],
        controllers: [candidates_controller_1.CandidatesController],
        providers: [candidates_service_1.CandidatesService],
        exports: [candidates_service_1.CandidatesService],
    })
], CandidatesModule);
//# sourceMappingURL=candidates.module.js.map