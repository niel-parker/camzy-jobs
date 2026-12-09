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
var AppConfigService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppConfigService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const system_taxonomy_entity_1 = require("./entities/system-taxonomy.entity");
const CONFIG_TAXONOMY_TYPE = 'PLATFORM_CONFIG';
const CONFIG_TAXONOMY_CODE = 'GLOBAL_APP_CONFIG';
let AppConfigService = AppConfigService_1 = class AppConfigService {
    constructor(taxonomyRepo) {
        this.taxonomyRepo = taxonomyRepo;
        this.logger = new common_1.Logger(AppConfigService_1.name);
        this.config = {
            id: 'cfg-default-1',
            siteName: 'Camzy Jobs',
            siteTagline: 'Enterprise Multi-Tenant Job Portal for Companies & Employers',
            siteDescription: 'Enterprise talent acquisition platform built for companies to post jobs, manage applicants, and source top talent.',
            supportEmail: 'support@camzyjobs.com',
            notificationEmail: process.env.ADMIN_NOTIFICATION_EMAIL || 'mercymafia17@gmail.com',
            defaultCurrency: 'INR',
            enableConsultancies: false,
            enableFreeJobPosting: true,
            enableResumeDownloads: true,
            requireEmailVerification: false,
            requireCompanyTaxVerification: true,
            employerOtpEmailEnabled: true,
            employerOtpSmsEnabled: true,
            maintenanceMode: false,
            defaultPlanId: 'starter',
            updatedAt: new Date().toISOString(),
        };
    }
    async onModuleInit() {
        try {
            const existing = await this.taxonomyRepo.findOne({
                where: { type: CONFIG_TAXONOMY_TYPE, code: CONFIG_TAXONOMY_CODE },
            });
            if (existing?.metaData && typeof existing.metaData === 'object') {
                this.config = {
                    ...this.config,
                    ...existing.metaData,
                    notificationEmail: existing.metaData.notificationEmail ||
                        process.env.ADMIN_NOTIFICATION_EMAIL ||
                        'mercymafia17@gmail.com',
                };
                this.logger.log(`Loaded persisted global settings from MySQL (Notification Email: ${this.config.notificationEmail})`);
            }
        }
        catch (err) {
            this.logger.warn(`Could not hydrate global app config from DB, using defaults: ${err?.message || err}`);
        }
    }
    getAppConfig() {
        return this.config;
    }
    getNotificationEmail() {
        return (this.config.notificationEmail?.trim() ||
            process.env.ADMIN_NOTIFICATION_EMAIL ||
            'mercymafia17@gmail.com');
    }
    async updateAppConfig(partial) {
        if (partial.notificationEmail !== undefined) {
            const cleanNotify = String(partial.notificationEmail).trim().toLowerCase();
            if (!cleanNotify || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanNotify)) {
                throw new common_1.BadRequestException('Please provide a valid Notification Email address.');
            }
            partial.notificationEmail = cleanNotify;
        }
        if (partial.employerOtpEmailEnabled !== undefined) {
            partial.employerOtpEmailEnabled = Boolean(partial.employerOtpEmailEnabled);
        }
        if (partial.employerOtpSmsEnabled !== undefined) {
            partial.employerOtpSmsEnabled = Boolean(partial.employerOtpSmsEnabled);
        }
        const nextEmailEnabled = partial.employerOtpEmailEnabled !== undefined
            ? partial.employerOtpEmailEnabled
            : this.config.employerOtpEmailEnabled;
        const nextSmsEnabled = partial.employerOtpSmsEnabled !== undefined
            ? partial.employerOtpSmsEnabled
            : this.config.employerOtpSmsEnabled;
        if (!nextEmailEnabled && !nextSmsEnabled) {
            throw new common_1.BadRequestException('At least one Employer Login OTP medium (Email or SMS) must remain active.');
        }
        this.config = {
            ...this.config,
            ...partial,
            updatedAt: new Date().toISOString(),
        };
        try {
            let record = await this.taxonomyRepo.findOne({
                where: { type: CONFIG_TAXONOMY_TYPE, code: CONFIG_TAXONOMY_CODE },
            });
            if (!record) {
                record = this.taxonomyRepo.create({
                    type: CONFIG_TAXONOMY_TYPE,
                    code: CONFIG_TAXONOMY_CODE,
                    name: 'Global Platform Settings',
                    description: 'Persisted Super Admin platform & notification settings',
                    isActive: true,
                    metaData: this.config,
                });
            }
            else {
                record.metaData = this.config;
            }
            await this.taxonomyRepo.save(record);
        }
        catch (err) {
            this.logger.error(`Failed to persist app config to MySQL: ${err?.message || err}`);
        }
        return this.config;
    }
};
exports.AppConfigService = AppConfigService;
exports.AppConfigService = AppConfigService = AppConfigService_1 = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(system_taxonomy_entity_1.SystemTaxonomy)),
    __metadata("design:paramtypes", [typeorm_2.Repository])
], AppConfigService);
//# sourceMappingURL=app-config.service.js.map