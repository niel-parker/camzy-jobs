import { OnModuleInit } from '@nestjs/common';
import { Repository } from 'typeorm';
import { SystemTaxonomy } from './entities/system-taxonomy.entity';
export interface AppConfigDto {
    id: string;
    siteName: string;
    siteTagline: string;
    siteDescription: string;
    supportEmail: string;
    notificationEmail: string;
    defaultCurrency: 'USD' | 'EUR' | 'GBP' | 'INR';
    enableConsultancies: boolean;
    enableFreeJobPosting: boolean;
    enableResumeDownloads: boolean;
    requireEmailVerification: boolean;
    requireCompanyTaxVerification: boolean;
    employerOtpEmailEnabled: boolean;
    employerOtpSmsEnabled: boolean;
    maintenanceMode: boolean;
    defaultPlanId: string;
    updatedAt: string;
}
export declare class AppConfigService implements OnModuleInit {
    private readonly taxonomyRepo;
    private readonly logger;
    private config;
    constructor(taxonomyRepo: Repository<SystemTaxonomy>);
    onModuleInit(): Promise<void>;
    getAppConfig(): AppConfigDto;
    getNotificationEmail(): string;
    updateAppConfig(partial: Partial<AppConfigDto>): Promise<AppConfigDto>;
}
