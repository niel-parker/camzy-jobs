import { Injectable, Logger, OnModuleInit, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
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

const CONFIG_TAXONOMY_TYPE = 'PLATFORM_CONFIG';
const CONFIG_TAXONOMY_CODE = 'GLOBAL_APP_CONFIG';

@Injectable()
export class AppConfigService implements OnModuleInit {
  private readonly logger = new Logger(AppConfigService.name);

  private config: AppConfigDto = {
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

  constructor(
    @InjectRepository(SystemTaxonomy)
    private readonly taxonomyRepo: Repository<SystemTaxonomy>,
  ) {}

  async onModuleInit() {
    try {
      const existing = await this.taxonomyRepo.findOne({
        where: { type: CONFIG_TAXONOMY_TYPE, code: CONFIG_TAXONOMY_CODE },
      });
      if (existing?.metaData && typeof existing.metaData === 'object') {
        this.config = {
          ...this.config,
          ...existing.metaData,
          notificationEmail:
            existing.metaData.notificationEmail ||
            process.env.ADMIN_NOTIFICATION_EMAIL ||
            'mercymafia17@gmail.com',
        };
        this.logger.log(`Loaded persisted global settings from MySQL (Notification Email: ${this.config.notificationEmail})`);
      }
    } catch (err: any) {
      this.logger.warn(`Could not hydrate global app config from DB, using defaults: ${err?.message || err}`);
    }
  }

  getAppConfig(): AppConfigDto {
    return this.config;
  }

  getNotificationEmail(): string {
    return (
      this.config.notificationEmail?.trim() ||
      process.env.ADMIN_NOTIFICATION_EMAIL ||
      'mercymafia17@gmail.com'
    );
  }

  async updateAppConfig(partial: Partial<AppConfigDto>): Promise<AppConfigDto> {
    if (partial.notificationEmail !== undefined) {
      const cleanNotify = String(partial.notificationEmail).trim().toLowerCase();
      if (!cleanNotify || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanNotify)) {
        throw new BadRequestException('Please provide a valid Notification Email address.');
      }
      partial.notificationEmail = cleanNotify;
    }

    if (partial.employerOtpEmailEnabled !== undefined) {
      partial.employerOtpEmailEnabled = Boolean(partial.employerOtpEmailEnabled);
    }
    if (partial.employerOtpSmsEnabled !== undefined) {
      partial.employerOtpSmsEnabled = Boolean(partial.employerOtpSmsEnabled);
    }

    const nextEmailEnabled =
      partial.employerOtpEmailEnabled !== undefined
        ? partial.employerOtpEmailEnabled
        : this.config.employerOtpEmailEnabled;
    const nextSmsEnabled =
      partial.employerOtpSmsEnabled !== undefined
        ? partial.employerOtpSmsEnabled
        : this.config.employerOtpSmsEnabled;

    if (!nextEmailEnabled && !nextSmsEnabled) {
      throw new BadRequestException('At least one Employer Login OTP medium (Email or SMS) must remain active.');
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
      } else {
        record.metaData = this.config;
      }
      await this.taxonomyRepo.save(record);
    } catch (err: any) {
      this.logger.error(`Failed to persist app config to MySQL: ${err?.message || err}`);
    }

    return this.config;
  }
}
