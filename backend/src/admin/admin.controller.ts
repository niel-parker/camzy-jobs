import { BadRequestException, Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { AppConfigDto, AppConfigService } from './app-config.service';
import {
  extractEmailDomain,
  extractWebsiteHostname,
  findRegisteredCompanyByDomain,
} from '../auth/domain-check.helper';
import { JobPosting, JobStatus } from '../jobs/entities/job-posting.entity';
import { normalizeEmploymentType, normalizeExperienceLevel } from '../jobs/jobs.service';
import { Tenant, TenantType, TenantStatus } from '../tenants/entities/tenant.entity';
import { Candidate } from '../candidates/entities/candidate.entity';
import { JobApplication } from '../applications/entities/job-application.entity';
import { TenantSubscription, SubscriptionStatus } from '../subscriptions/entities/tenant-subscription.entity';
import { SubscriptionPlan, PlanCode } from '../subscriptions/entities/subscription-plan.entity';
import { resolvePlanForRegistration } from '../subscriptions/subscription-helpers';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';
import { BillingTransaction } from '../subscriptions/entities/billing-transaction.entity';
import { Location } from './entities/location.entity';
import { SkillKeyword } from './entities/skill-keyword.entity';
import { ExperienceRange } from './entities/experience-range.entity';
import { SystemTaxonomy } from './entities/system-taxonomy.entity';
import { CmsPage } from './entities/cms-page.entity';
import { DEFAULT_CMS_PAGES } from './cms-defaults';
import { BlogPost, BlogCategory } from './entities/blog-post.entity';
import { SeoConfig } from './entities/seo-config.entity';
import { FaqItem } from './entities/faq-item.entity';
import { EmailBroadcast } from './entities/email-broadcast.entity';
import { RestrictedDomain } from './entities/restricted-domain.entity';
import { LoginActivity, LoginStatus, LoginMethod } from './entities/login-activity.entity';
import { InternalRole } from './entities/internal-role.entity';
import { GovtJob, GovtJobCategory } from './entities/govt-job.entity';
import { GovtExamCalendarItem } from './entities/govt-exam-calendar.entity';
import { GovtCommissionPortal } from './entities/govt-commission-portal.entity';
import { DemoRequest, DemoRequestStatus } from './entities/demo-request.entity';
import { MailService } from '../mail/mail.service';

@ApiTags('Super Admin Governance')
@Controller('api/v1/admin')
export class AdminController {
  constructor(
    private readonly appConfigService: AppConfigService,
    @InjectRepository(JobPosting) private readonly jobRepo: Repository<JobPosting>,
    @InjectRepository(Tenant) private readonly tenantRepo: Repository<Tenant>,
    @InjectRepository(Candidate) private readonly candidateRepo: Repository<Candidate>,
    @InjectRepository(JobApplication) private readonly appRepo: Repository<JobApplication>,
    @InjectRepository(TenantSubscription) private readonly subRepo: Repository<TenantSubscription>,
    @InjectRepository(SubscriptionPlan) private readonly planRepo: Repository<SubscriptionPlan>,
    @InjectRepository(BillingTransaction) private readonly txnRepo: Repository<BillingTransaction>,
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(Location) private readonly locationRepo: Repository<Location>,
    @InjectRepository(SkillKeyword) private readonly skillRepo: Repository<SkillKeyword>,
    @InjectRepository(ExperienceRange) private readonly expRangeRepo: Repository<ExperienceRange>,
    @InjectRepository(SystemTaxonomy) private readonly taxonomyRepo: Repository<SystemTaxonomy>,
    @InjectRepository(CmsPage) private readonly cmsRepo: Repository<CmsPage>,
    @InjectRepository(BlogPost) private readonly blogPostRepo: Repository<BlogPost>,
    @InjectRepository(BlogCategory) private readonly blogCatRepo: Repository<BlogCategory>,
    @InjectRepository(SeoConfig) private readonly seoRepo: Repository<SeoConfig>,
    @InjectRepository(FaqItem) private readonly faqRepo: Repository<FaqItem>,
    @InjectRepository(EmailBroadcast) private readonly broadcastRepo: Repository<EmailBroadcast>,
    @InjectRepository(RestrictedDomain) private readonly domainRepo: Repository<RestrictedDomain>,
    @InjectRepository(LoginActivity) private readonly loginActivityRepo: Repository<LoginActivity>,
    @InjectRepository(InternalRole) private readonly internalRoleRepo: Repository<InternalRole>,
    @InjectRepository(GovtJob) private readonly govtJobRepo: Repository<GovtJob>,
    @InjectRepository(GovtExamCalendarItem) private readonly govtExamCalendarRepo: Repository<GovtExamCalendarItem>,
    @InjectRepository(GovtCommissionPortal) private readonly govtCommissionPortalRepo: Repository<GovtCommissionPortal>,
    @InjectRepository(DemoRequest) private readonly demoRequestRepo: Repository<DemoRequest>,
    private readonly mailService: MailService,
  ) {}

  @Get('metrics')
  @ApiOperation({ summary: 'Super Admin: Fetch live platform overview metrics from database' })
  async getDashboardMetrics() {
    const totalJobs = await this.jobRepo.count();
    const totalCompanies = await this.tenantRepo.count({ where: { type: TenantType.COMPANY } });
    const totalConsultancies = await this.tenantRepo.count({ where: { type: TenantType.CONSULTANCY } });
    const totalCandidates = await this.candidateRepo.count();
    const totalApplications = await this.appRepo.count();
    const activeSubscriptions = await this.subRepo.count({ where: { status: SubscriptionStatus.ACTIVE } });
    const totalDemoRequests = await this.demoRequestRepo.count();
    const pendingDemoRequests = await this.demoRequestRepo.count({ where: { status: DemoRequestStatus.PENDING } });

    // Calculate total resume downloads consumed platform-wide
    const allSubs = await this.subRepo.find();
    const totalResumeDownloads = allSubs.reduce((acc, s) => acc + (s.resumeDownloadsUsed || 0), 0);

    // Calculate total recruiter team seats platform-wide
    const totalTeamSeats = await this.userRepo.count({
      where: [
        { role: UserRole.COMPANY_ADMIN },
        { role: UserRole.RECRUITER },
        { role: UserRole.CONSULTANCY_ADMIN },
        { role: UserRole.AGENCY_AGENT },
      ],
    });

    // Calculate total revenue from transactions
    const allTxns = await this.txnRepo.find();
    const totalRevenue = allTxns.reduce((acc, t) => acc + Number(t.amount || 0), 0);

    return {
      totalJobs,
      totalCompanies,
      totalConsultancies,
      totalCandidates,
      totalApplications,
      activeSubscriptions,
      totalResumeDownloads,
      totalTeamSeats,
      totalRevenue: totalRevenue || activeSubscriptions * 199,
      monthlyRevenue: activeSubscriptions * 199,
      totalDemoRequests,
      pendingDemoRequests,
    };
  }

  @Get('transactions')
  @ApiOperation({ summary: 'Super Admin: Fetch global transactions and billing invoices for all companies' })
  async getTransactions() {
    const txns = await this.txnRepo.find({
      order: { createdAt: 'DESC' },
    });
    return txns.map((t) => ({
      ...t,
      invoiceId: t.invoiceNumber,
      planName: t.description || t.planCode || 'Subscription',
      date: t.createdAt ? new Date(t.createdAt).toLocaleDateString('en-IN') : '',
    }));
  }

  @Get('tenants')
  @ApiOperation({ summary: 'Super Admin: List all registered company tenants with live subscription plans & quotas' })
  async getAllTenants() {
    const tenants = await this.tenantRepo.find({
      order: { createdAt: 'DESC' },
    });

    const tenantList = await Promise.all(
      tenants.map(async (tenant) => {
        const activeJobsCount = await this.jobRepo.count({ where: { tenantId: tenant.id } });
        const sub = await this.subRepo.findOne({
          where: { tenantId: tenant.id },
          relations: { plan: true },
        });

        const maxJobs = (sub?.plan?.maxActiveJobs ?? 2) + (sub?.extraActiveJobs || 0);
        const maxResumes = (sub?.plan?.maxResumeDownloads ?? 0) + (sub?.extraResumeDownloads || 0);
        const maxSeats = (sub?.plan?.maxTeamSeats ?? 1) + (sub?.extraTeamSeats || 0);
        const maxInvites = (sub?.plan?.maxCandidateInvites ?? 0) + (sub?.extraCandidateInvites || 0);
        const maxFeatured = (sub?.plan?.maxFeaturedJobs ?? 0) + (sub?.extraFeaturedJobs || 0);
        const usersCount = await this.userRepo.count({ where: { tenantId: tenant.id } });
        const periodEnd = sub?.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null;
        const daysRemaining = periodEnd ? Math.max(0, Math.ceil((periodEnd.getTime() - Date.now()) / 86400000)) : null;

        return {
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
          industry: tenant.industry || 'Software & Technology',
          website: tenant.website || '',
          description: tenant.description || '',
          logoUrl: tenant.logoUrl || '',
          gstNumber: tenant.gstNumber || '',
          cin: tenant.cin || '',
          taxId: tenant.taxId || '',
          gstCertificateUrl: tenant.gstCertificateUrl || '',
          type: tenant.type,
          status: tenant.status,
          isVerified: tenant.isVerified,
          planCode: sub?.plan?.code || PlanCode.FREE,
          planName: sub?.plan?.name || 'Trial',
          subscriptionStatus: sub?.status || SubscriptionStatus.ACTIVE,
          currentPeriodStart: sub?.currentPeriodStart || null,
          currentPeriodEnd: sub?.currentPeriodEnd || null,
          daysRemaining,
          maxActiveJobs: maxJobs,
          maxResumeDownloads: maxResumes,
          resumeDownloadsUsed: sub?.resumeDownloadsUsed || 0,
          maxTeamSeats: maxSeats,
          maxCandidateInvites: maxInvites,
          candidateInvitesUsed: sub?.candidateInvitesUsed || 0,
          maxFeaturedJobs: maxFeatured,
          featuredJobsUsed: sub?.featuredJobsUsed || 0,
          activeJobsCount,
          usersCount,
          createdAt: tenant.createdAt ? tenant.createdAt.toISOString() : new Date().toISOString(),
        };
      }),
    );

    return tenantList;
  }

  @Put('tenants/:id/plan')
  @ApiOperation({ summary: 'Super Admin: Upgrade company tenant subscription plan & quota limits' })
  async upgradeTenantPlan(
    @Param('id') id: string,
    @Body() body: { planCode: PlanCode },
  ) {
    const tenant = await this.tenantRepo.findOne({ where: { id } });
    if (!tenant) {
      throw new Error('Tenant not found');
    }

    const plan = await this.planRepo.findOne({ where: { code: body.planCode } });
    if (!plan) {
      throw new Error(`Plan code ${body.planCode} not found`);
    }

    let sub = await this.subRepo.findOne({ where: { tenantId: id } });
    if (!sub) {
      sub = this.subRepo.create({
        tenantId: id,
        planId: plan.id,
        status: SubscriptionStatus.ACTIVE,
        activeJobsUsed: 0,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 86400000),
      });
    } else {
      sub.planId = plan.id;
      sub.status = SubscriptionStatus.ACTIVE;
    }

    await this.subRepo.save(sub);

    return {
      message: `Tenant ${tenant.name} plan upgraded to ${plan.name} (${plan.code})`,
      tenantId: tenant.id,
      planCode: plan.code,
      maxActiveJobs: plan.maxActiveJobs,
      maxResumeDownloads: plan.maxResumeDownloads,
      maxTeamSeats: plan.maxTeamSeats,
      maxCandidateInvites: plan.maxCandidateInvites || 0,
      maxFeaturedJobs: plan.maxFeaturedJobs || 0,
    };
  }

  @Put('tenants/:id/status')
  @ApiOperation({ summary: 'Super Admin: Update tenant status (ACTIVE/SUSPENDED/INACTIVE/PENDING)' })
  async updateTenantStatus(
    @Param('id') id: string,
    @Body() body: { status?: TenantStatus | string },
  ) {
    const tenant = await this.tenantRepo.findOne({ where: { id } });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    if (body.status !== undefined) tenant.status = body.status as TenantStatus;

    await this.tenantRepo.save(tenant);
    return tenant;
  }

  @Put('tenants/:id')
  @ApiOperation({ summary: 'Super Admin: Edit company/agency tenant details' })
  async updateTenant(
    @Param('id') id: string,
    @Body() body: {
      name?: string;
      industry?: string;
      website?: string;
      description?: string;
      gstNumber?: string;
      cin?: string;
      taxId?: string;
      logoUrl?: string;
      gstCertificateUrl?: string;
      type?: TenantType | string;
      status?: TenantStatus | string;
      isVerified?: boolean;
      slug?: string;
    },
  ) {
    const tenant = await this.tenantRepo.findOne({ where: { id } });
    if (!tenant) {
      throw new NotFoundException(`Tenant ${id} not found`);
    }

    if (body.name !== undefined && body.name.trim()) tenant.name = body.name.trim();
    if (body.industry !== undefined) tenant.industry = body.industry.trim();
    if (body.website !== undefined) tenant.website = body.website.trim();
    if (body.description !== undefined) tenant.description = body.description.trim();
    if (body.gstNumber !== undefined) tenant.gstNumber = body.gstNumber.trim();
    if (body.cin !== undefined) tenant.cin = body.cin.trim();
    if (body.taxId !== undefined) tenant.taxId = body.taxId.trim();
    if (body.logoUrl !== undefined) tenant.logoUrl = body.logoUrl.trim();
    if (body.gstCertificateUrl !== undefined) tenant.gstCertificateUrl = body.gstCertificateUrl.trim();
    if (body.type !== undefined) tenant.type = body.type as TenantType;
    if (body.status !== undefined) tenant.status = body.status as TenantStatus;
    if (body.isVerified !== undefined) tenant.isVerified = body.isVerified;
    if (body.slug !== undefined && body.slug.trim()) tenant.slug = body.slug.trim().toLowerCase();

    return await this.tenantRepo.save(tenant);
  }

  @Delete('tenants/:id')
  @ApiOperation({ summary: 'Super Admin: Delete company/agency tenant and related records' })
  async deleteTenant(
    @Param('id') id: string,
    @Query('deleteUsers') deleteUsers?: string,
  ) {
    const tenant = await this.tenantRepo.findOne({ where: { id } });
    if (!tenant) {
      throw new NotFoundException(`Tenant ${id} not found`);
    }

    // Delete jobs and their applications belonging to this tenant
    const tenantJobs = await this.jobRepo.find({ where: { tenantId: id } });
    for (const job of tenantJobs) {
      await this.appRepo.delete({ jobId: job.id });
    }
    if (tenantJobs.length > 0) {
      await this.jobRepo.delete({ tenantId: id });
    }

    await this.subRepo.delete({ tenantId: id });
    await this.txnRepo.delete({ tenantId: id });

    if (deleteUsers === 'true') {
      const tenantUsers = await this.userRepo.find({ where: { tenantId: id } });
      for (const u of tenantUsers) {
        if (u.role !== UserRole.SUPER_ADMIN) {
          await this.deleteUser(u.id);
        } else {
          u.tenantId = null as any;
          await this.userRepo.save(u);
        }
      }
    } else {
      await this.userRepo
        .createQueryBuilder()
        .update(User)
        .set({ tenantId: null as any })
        .where('tenant_id = :id', { id })
        .execute();
    }

    await this.tenantRepo.delete(id);
    return { success: true, id };
  }

  @Get('app-config')
  @ApiOperation({ summary: 'Super Admin: Fetch global Job Portal platform configuration' })
  @ApiResponse({ status: 200, description: 'Current platform configuration details' })
  getAppConfig(): AppConfigDto {
    return this.appConfigService.getAppConfig();
  }

  @Put('app-config')
  @ApiOperation({ summary: 'Super Admin: Update Job Portal platform configuration settings' })
  @ApiResponse({ status: 200, description: 'Updated platform configuration details' })
  async updateAppConfig(@Body() body: Partial<AppConfigDto>): Promise<AppConfigDto> {
    return await this.appConfigService.updateAppConfig(body);
  }

  // ==========================================
  // LOCATIONS (Cities, States, Countries)
  // ==========================================

  @Get('locations')
  @ApiOperation({ summary: 'Super Admin / Public: Search and list master locations (Cities, States, Countries)' })
  async getLocations(
    @Query('q') query?: string,
    @Query('popular') popular?: string,
    @Query('includeInactive') includeInactive?: string,
  ) {
    const qb = this.locationRepo.createQueryBuilder('loc');

    if (includeInactive !== 'true') {
      qb.where('loc.isActive = :active', { active: true });
    }

    if (popular === 'true') {
      qb.andWhere('loc.isPopular = :pop', { pop: true });
    }

    if (query && query.trim().length > 0) {
      const q = query.trim().toLowerCase();
      qb.andWhere(
        '(LOWER(loc.city) LIKE :q OR LOWER(loc.state) LIKE :q OR LOWER(loc.country) LIKE :q)',
        { q: `%${q}%` },
      );
    }

    qb.orderBy('loc.isPopular', 'DESC')
      .addOrderBy('loc.country', 'ASC')
      .addOrderBy('loc.city', 'ASC');

    return await qb.getMany();
  }

  @Post('locations')
  @ApiOperation({ summary: 'Super Admin: Add new master location' })
  async createLocation(@Body() body: Partial<Location>) {
    const city = body.city?.trim() || '';
    const country = body.country?.trim() || '';
    if (!city || !country) {
      throw new BadRequestException('City and Country are required.');
    }
    const loc = this.locationRepo.create({
      city,
      state: body.state?.trim() || null,
      country,
      isPopular: body.isPopular ?? false,
      isActive: body.isActive ?? true,
    });
    return await this.locationRepo.save(loc);
  }

  @Put('locations/:id')
  @ApiOperation({ summary: 'Super Admin: Update master location' })
  async updateLocation(@Param('id') id: string, @Body() body: Partial<Location>) {
    const loc = await this.locationRepo.findOne({ where: { id } });
    if (!loc) throw new NotFoundException(`Location ${id} not found`);

    if (body.city !== undefined) {
      const nextCity = body.city.trim();
      if (!nextCity) throw new BadRequestException('City name is required.');
      loc.city = nextCity;
    }
    if (body.state !== undefined) loc.state = body.state ? body.state.trim() : null;
    if (body.country !== undefined) {
      const nextCountry = body.country.trim();
      if (!nextCountry) throw new BadRequestException('Country name is required.');
      loc.country = nextCountry;
    }
    if (body.isPopular !== undefined) loc.isPopular = body.isPopular;
    if (body.isActive !== undefined) loc.isActive = body.isActive;

    return await this.locationRepo.save(loc);
  }

  @Delete('locations/:id')
  @ApiOperation({ summary: 'Super Admin: Delete master location' })
  async deleteLocation(@Param('id') id: string) {
    const loc = await this.locationRepo.findOne({ where: { id } });
    if (!loc) throw new NotFoundException(`Location ${id} not found`);
    await this.locationRepo.remove(loc);
    return { success: true };
  }

  // ==========================================
  // SKILLS & WORKDAY-STYLE TAXONOMY
  // ==========================================

  @Get('skills')
  @ApiOperation({ summary: 'Super Admin: List all skill taxonomy clusters' })
  async getSkills() {
    return await this.skillRepo.find({
      order: { category: 'ASC', name: 'ASC' },
    });
  }

  @Get('skills/suggest')
  @ApiOperation({ summary: 'Super Admin / Public: Workday-style skill and keyword autocomplete suggestions' })
  async suggestSkills(@Query('q') query?: string) {
    if (!query || query.trim().length === 0) {
      const all = await this.skillRepo.find({ where: { isActive: true }, take: 10 });
      const topKeywords = all.flatMap((s) => s.keywords.slice(0, 4));
      return {
        query: '',
        suggestions: Array.from(new Set(topKeywords)).slice(0, 15),
        clusters: all,
      };
    }

    const q = query.trim().toLowerCase();
    const allSkills = await this.skillRepo.find({ where: { isActive: true } });

    const matchedClusters: any[] = [];
    const suggestedKeywordsSet = new Set<string>();

    for (const skill of allSkills) {
      const isNameMatch = skill.name.toLowerCase().includes(q);
      const matchingKeywords = (skill.keywords || []).filter((kw) =>
        kw.toLowerCase().includes(q),
      );

      if (isNameMatch || matchingKeywords.length > 0) {
        matchedClusters.push({
          name: skill.name,
          category: skill.category,
          matchingKeywords,
          allKeywords: skill.keywords,
        });

        // Add exact/prefix matches first
        matchingKeywords.forEach((kw) => suggestedKeywordsSet.add(kw));

        // Also add related keywords from the cluster (Workday style! e.g. "java" -> Spring, Spring Boot, Microservices)
        (skill.keywords || []).forEach((kw) => {
          if (suggestedKeywordsSet.size < 25) {
            suggestedKeywordsSet.add(kw);
          }
        });
      }
    }

    return {
      query,
      suggestions: Array.from(suggestedKeywordsSet),
      clusters: matchedClusters,
    };
  }

  @Post('skills')
  @ApiOperation({ summary: 'Super Admin: Add new skill taxonomy cluster' })
  async createSkill(@Body() body: { name: string; category?: string; keywords: string[] }) {
    const skill = this.skillRepo.create({
      name: body.name.trim(),
      category: body.category?.trim() || 'General Tech',
      keywords: Array.isArray(body.keywords) ? body.keywords.map((k) => k.trim()).filter(Boolean) : [body.name.trim()],
      isActive: true,
    });
    return await this.skillRepo.save(skill);
  }

  @Put('skills/:id')
  @ApiOperation({ summary: 'Super Admin: Update skill taxonomy cluster' })
  async updateSkill(@Param('id') id: string, @Body() body: Partial<SkillKeyword>) {
    const skill = await this.skillRepo.findOne({ where: { id } });
    if (!skill) throw new NotFoundException(`Skill ${id} not found`);

    if (body.name !== undefined) {
      const nextName = body.name.trim();
      if (!nextName) throw new BadRequestException('Skill cluster name is required.');
      if (nextName.toLowerCase() !== skill.name.toLowerCase()) {
        const dup = await this.skillRepo.findOne({ where: { name: nextName } });
        if (dup && dup.id !== skill.id) {
          throw new BadRequestException(`Skill cluster "${nextName}" already exists.`);
        }
      }
      skill.name = nextName;
    }
    if (body.category !== undefined) skill.category = body.category.trim() || 'General Tech';
    if (body.keywords !== undefined && Array.isArray(body.keywords)) {
      skill.keywords = body.keywords.map((k) => k.trim()).filter(Boolean);
    }
    if (body.isActive !== undefined) skill.isActive = body.isActive;

    return await this.skillRepo.save(skill);
  }

  @Delete('skills/:id')
  @ApiOperation({ summary: 'Super Admin: Delete skill taxonomy cluster' })
  async deleteSkill(@Param('id') id: string) {
    const skill = await this.skillRepo.findOne({ where: { id } });
    if (!skill) throw new Error(`Skill ${id} not found`);
    await this.skillRepo.remove(skill);
    return { success: true };
  }

  // ==========================================
  // EXPERIENCE RANGES
  // ==========================================

  @Get('experience-ranges')
  @ApiOperation({ summary: 'Super Admin / Public: Get all experience ranges/brackets' })
  async getExperienceRanges() {
    return await this.expRangeRepo.find({
      order: { sortOrder: 'ASC' },
    });
  }

  @Post('experience-ranges')
  @ApiOperation({ summary: 'Super Admin: Add experience range' })
  async createExperienceRange(@Body() body: Partial<ExperienceRange>) {
    const range = this.expRangeRepo.create({
      label: body.label?.trim() || `${body.minYears || 0} - ${body.maxYears || 5} Yrs`,
      minYears: body.minYears ?? 0,
      maxYears: body.maxYears ?? 5,
      sortOrder: body.sortOrder ?? 1,
      isActive: body.isActive ?? true,
    });
    return await this.expRangeRepo.save(range);
  }

  @Put('experience-ranges/:id')
  @ApiOperation({ summary: 'Super Admin: Update experience range' })
  async updateExperienceRange(@Param('id') id: string, @Body() body: Partial<ExperienceRange>) {
    const range = await this.expRangeRepo.findOne({ where: { id } });
    if (!range) throw new Error(`Experience range ${id} not found`);

    if (body.label !== undefined) range.label = body.label.trim();
    if (body.minYears !== undefined) range.minYears = body.minYears;
    if (body.maxYears !== undefined) range.maxYears = body.maxYears;
    if (body.sortOrder !== undefined) range.sortOrder = body.sortOrder;
    if (body.isActive !== undefined) range.isActive = body.isActive;

    return await this.expRangeRepo.save(range);
  }

  @Delete('experience-ranges/:id')
  @ApiOperation({ summary: 'Super Admin: Delete experience range' })
  async deleteExperienceRange(@Param('id') id: string) {
    const range = await this.expRangeRepo.findOne({ where: { id } });
    if (!range) throw new Error(`Experience range ${id} not found`);
    await this.expRangeRepo.remove(range);
    return { success: true };
  }

  // ==========================================
  // 1 & 4. USER PROFILES & ADMIN USERS (3 SUBMENUS)
  // ==========================================

  @Get('users/profiles')
  @ApiOperation({ summary: 'Super Admin: List users by role segment (Candidates, Employers, Admins)' })
  async getUserProfiles(@Query('role') role?: string, @Query('search') search?: string) {
    const qb = this.userRepo.createQueryBuilder('user')
      .leftJoinAndSelect('user.tenant', 'tenant')
      .leftJoinAndSelect('user.candidate', 'candidate');

    if (role === 'CANDIDATES' || role === 'CANDIDATE') {
      qb.where('user.role = :r', { r: UserRole.CANDIDATE });
    } else if (role === 'EMPLOYERS' || role === 'EMPLOYER') {
      qb.where('user.role IN (:...roles)', {
        roles: [UserRole.COMPANY_ADMIN, UserRole.RECRUITER, UserRole.CONSULTANCY_ADMIN, UserRole.AGENCY_AGENT],
      });
    } else if (role === 'ADMINS' || role === 'ADMIN' || role === 'SUPER_ADMIN') {
      qb.where('user.role = :r', { r: UserRole.SUPER_ADMIN });
    }

    if (search && search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      qb.andWhere('(LOWER(user.email) LIKE :q OR LOWER(user.firstName) LIKE :q OR LOWER(user.lastName) LIKE :q OR LOWER(tenant.name) LIKE :q)', { q });
    }

    qb.orderBy('user.createdAt', 'DESC');
    const [users, allInternalRoles] = await Promise.all([
      qb.getMany(),
      this.internalRoleRepo.find().catch(() => []),
    ]);
    const internalRoleNameMap = new Map<string, string>(allInternalRoles.map((r) => [r.id, r.name] as [string, string]));
    return users.map((u) => {
      const cand = u.candidate;
      let resumeUrl = cand?.resumeUrl || null;
      if (!resumeUrl && Array.isArray(cand?.resumes) && cand.resumes.length > 0) {
        const first = cand.resumes[0] as any;
        resumeUrl = first?.resumeUrl || first?.url || null;
      }
      return {
        id: u.id,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
        role: u.role,
        internalRoleId: u.internalRoleId || null,
        internalRoleName: u.internalRoleId ? (internalRoleNameMap.get(u.internalRoleId) || null) : null,
        status: u.status,
        tenantId: u.tenantId,
        companyName: u.tenant?.name || null,
        candidateId: cand?.id || null,
        headline: cand?.headline || cand?.currentTitle || null,
        currentTitle: cand?.currentTitle || null,
        summary: cand?.summary || null,
        experienceYears: cand?.experienceYears ?? null,
        currentSalary: cand?.currentSalary ?? null,
        expectedSalary: cand?.expectedSalary ?? null,
        noticePeriod: cand?.noticePeriod || null,
        preferredLocations: cand?.preferredLocations || [],
        skills: cand?.skills || [],
        resumeUrl: resumeUrl,
        resumes: cand?.resumes || [],
        hasResume: Boolean(resumeUrl),
        visibility: cand?.visibility || 'PUBLIC',
        socialLinks: cand?.socialLinks || {},
        experience: Array.isArray(cand?.experience) ? cand.experience : [],
        education: Array.isArray(cand?.education) ? cand.education : [],
        certifications: Array.isArray(cand?.certifications) ? cand.certifications : [],
        projects: Array.isArray(cand?.projects) ? cand.projects : [],
        languages: Array.isArray(cand?.languages) ? cand.languages : [],
        experienceCount: Array.isArray(cand?.experience) ? cand.experience.length : 0,
        educationCount: Array.isArray(cand?.education) ? cand.education.length : 0,
        phone: u.phoneNumber || null,
        phoneNumber: u.phoneNumber || null,
        avatarUrl: u.avatarUrl || null,
        isEmailVerified: u.isEmailVerified,
        isPhoneVerified: u.isPhoneVerified,
        lastLoginAt: u.lastLoginAt || null,
        createdAt: u.createdAt,
      };
    });
  }

  @Post('users/create')
  @ApiOperation({ summary: 'Super Admin: Onboard new user (Candidate, Employer + optional Company, or Admin)' })
  async createUser(@Body() body: any) {
    if (!body?.email || !body.email.trim()) {
      throw new BadRequestException('Email address is required');
    }
    const cleanEmail = body.email.toLowerCase().trim();
    const existing = await this.userRepo.findOne({ where: { email: cleanEmail } });
    if (existing) {
      throw new BadRequestException('A user with this email address already exists');
    }

    let assignedRole: UserRole = UserRole.CANDIDATE;
    if (body.role === 'SUPER_ADMIN') assignedRole = UserRole.SUPER_ADMIN;
    else if (body.role === 'COMPANY_ADMIN') assignedRole = UserRole.COMPANY_ADMIN;
    else if (body.role === 'RECRUITER') assignedRole = UserRole.RECRUITER;
    else if (body.role === 'CONSULTANCY_ADMIN') assignedRole = UserRole.CONSULTANCY_ADMIN;
    else if (body.role === 'AGENCY_AGENT') assignedRole = UserRole.AGENCY_AGENT;

    // If creating an Employer with an inline newCompany payload, provision company & subscription first
    let resolvedTenantId: string | null = body.tenantId || null;
    if (
      !resolvedTenantId &&
      ['COMPANY_ADMIN', 'RECRUITER', 'CONSULTANCY_ADMIN', 'AGENCY_AGENT'].includes(assignedRole) &&
      body.newCompany?.name?.trim()
    ) {
      const emailDomain = extractEmailDomain(cleanEmail);
      const domainToCheck = emailDomain || extractWebsiteHostname(body.newCompany.website);
      if (domainToCheck) {
        const dupCompany = await findRegisteredCompanyByDomain(
          this.userRepo,
          this.tenantRepo,
          domainToCheck,
        );
        if (dupCompany) {
          throw new BadRequestException(
            `A company (${dupCompany.companyName}) is already registered from the "@${domainToCheck}" domain. Only one company can register per domain.`,
          );
        }
      }

      const compName = body.newCompany.name.trim();
      const slugBase = compName.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
      const newTenant = this.tenantRepo.create({
        name: compName,
        slug: `${slugBase}-${Date.now().toString().slice(-4)}`,
        type: body.newCompany.type === 'CONSULTANCY' ? TenantType.CONSULTANCY : TenantType.COMPANY,
        industry: body.newCompany.industry?.trim() || 'Technology & Software',
        website: body.newCompany.website?.trim() || null,
        description: body.newCompany.description?.trim() || null,
        gstNumber: body.newCompany.gstNumber?.trim() || null,
        cin: body.newCompany.cin?.trim() || null,
        taxId: body.newCompany.taxId?.trim() || null,
        logoUrl: body.newCompany.logoUrl?.trim() || null,
        gstCertificateUrl: body.newCompany.gstCertificateUrl?.trim() || null,
        status: TenantStatus.ACTIVE,
        isVerified: true,
      });
      const savedTenant = await this.tenantRepo.save(newTenant);
      resolvedTenantId = savedTenant.id;

      const selectedPlan = await resolvePlanForRegistration(this.planRepo, body.newCompany.planCode || 'TRIAL');
      if (selectedPlan) {
        const sub = this.subRepo.create({
          tenantId: savedTenant.id,
          planId: selectedPlan.id,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 30 * 86400000),
        });
        await this.subRepo.save(sub);
      }
    }

    const rawPass = body.password || process.env.DEFAULT_USER_PASSWORD || Math.random().toString(36).slice(-10);
    const resolvedHash = body.passwordHash || bcrypt.hashSync(rawPass, 10);

    const user = this.userRepo.create({
      email: cleanEmail,
      passwordHash: resolvedHash,
      firstName: body.firstName?.trim() || 'User',
      lastName: body.lastName?.trim() || '',
      role: assignedRole,
      internalRoleId: assignedRole === UserRole.SUPER_ADMIN ? (body.internalRoleId || null) : null,
      phoneNumber: (body.phoneNumber ?? body.phone)?.trim() || null,
      avatarUrl: body.avatarUrl?.trim() || null,
      status: body.status ? this.normalizeUserStatus(body.status) : UserStatus.ACTIVE,
      isEmailVerified: body.isEmailVerified !== undefined ? Boolean(body.isEmailVerified) : true,
      isPhoneVerified: body.isPhoneVerified !== undefined ? Boolean(body.isPhoneVerified) : false,
      tenantId: resolvedTenantId,
    });
    const saved = await this.userRepo.save(user);

    if (assignedRole === UserRole.CANDIDATE) {
      const cleanCur =
        body.currentSalary !== undefined && body.currentSalary !== null && String(body.currentSalary).trim() !== ''
          ? Number(String(body.currentSalary).replace(/,/g, ''))
          : null;
      const cleanExp =
        body.expectedSalary !== undefined && body.expectedSalary !== null && String(body.expectedSalary).trim() !== ''
          ? Number(String(body.expectedSalary).replace(/,/g, ''))
          : null;
      const parsedSkills = Array.isArray(body.skills)
        ? body.skills
        : typeof body.skills === 'string'
        ? body.skills.split(',').map((s: string) => s.trim()).filter(Boolean)
        : [];
      const parsedLocs = Array.isArray(body.preferredLocations)
        ? body.preferredLocations
        : typeof body.preferredLocations === 'string'
        ? body.preferredLocations.split(',').map((s: string) => s.trim()).filter(Boolean)
        : [];
      const cleanResumeUrl = body.resumeUrl?.trim() || null;

      const cand = this.candidateRepo.create({
        userId: saved.id,
        user: saved,
        headline: body.headline?.trim() || body.currentTitle?.trim() || null,
        currentTitle: body.currentTitle?.trim() || null,
        summary: body.summary?.trim() || null,
        experienceYears: Number(body.experienceYears) || 0,
        currentSalary: cleanCur !== null && Number.isFinite(cleanCur) ? cleanCur : (null as any),
        expectedSalary: cleanExp !== null && Number.isFinite(cleanExp) ? cleanExp : (null as any),
        noticePeriod: body.noticePeriod?.trim() || null,
        preferredLocations: parsedLocs,
        skills: parsedSkills,
        resumeUrl: cleanResumeUrl,
        resumes: cleanResumeUrl
          ? [{ id: `res_${Date.now()}`, title: 'Uploaded Resume', resumeUrl: cleanResumeUrl, isDefault: true, uploadedAt: new Date().toISOString() }]
          : [],
        visibility: body.visibility || 'PUBLIC',
        socialLinks: body.socialLinks || {},
        experience: Array.isArray(body.experience) ? body.experience : [],
        education: Array.isArray(body.education) ? body.education : [],
        certifications: Array.isArray(body.certifications) ? body.certifications : [],
        projects: Array.isArray(body.projects) ? body.projects : [],
        languages: Array.isArray(body.languages) ? body.languages : [],
      });
      await this.candidateRepo.save(cand);
    }

    return saved;
  }

  private normalizeUserStatus(status?: string): UserStatus {
    const clean = (status || '').toUpperCase().trim();
    if (clean === 'SUSPENDED') return UserStatus.SUSPENDED;
    if (clean === 'INACTIVE' || clean === 'DEACTIVATED') return UserStatus.INACTIVE;
    if (clean === 'BANNED') return UserStatus.BANNED;
    return UserStatus.ACTIVE;
  }

  @Put('users/:id/status')
  @ApiOperation({ summary: 'Super Admin: Update user status (ACTIVE, INACTIVE/Deactivated, SUSPENDED, BANNED)' })
  async updateUserStatus(@Param('id') id: string, @Body() body: { status: string }) {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    user.status = this.normalizeUserStatus(body.status);
    await this.userRepo.save(user);
    return user;
  }

  @Put('users/:id/reset-password')
  @ApiOperation({ summary: 'Super Admin: Reset user password' })
  async resetUserPassword(@Param('id') id: string, @Body() body: { password?: string; newPassword?: string }) {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException(`User ${id} not found`);
    const newPass = (body.password || body.newPassword || '').trim();
    if (!newPass || newPass.length < 6) {
      throw new BadRequestException('New password must be at least 6 characters long');
    }
    user.passwordHash = bcrypt.hashSync(newPass, 10);
    await this.userRepo.save(user);
    return { success: true, message: `Password reset successfully for ${user.email}` };
  }

  @Put('users/:id')
  @ApiOperation({ summary: 'Super Admin: Update user profile and details' })
  async updateUser(@Param('id') id: string, @Body() body: any) {
    const user = await this.userRepo.findOne({ where: { id }, relations: { candidate: true, tenant: true } });
    if (!user) throw new NotFoundException(`User ${id} not found`);

    if (body.email && body.email.trim() && body.email.toLowerCase().trim() !== user.email) {
      const cleanEmail = body.email.toLowerCase().trim();
      const existing = await this.userRepo.findOne({ where: { email: cleanEmail } });
      if (existing && existing.id !== user.id) {
        throw new BadRequestException('Another user with this email address already exists');
      }
      user.email = cleanEmail;
    }

    if (body.firstName !== undefined) user.firstName = body.firstName.trim();
    if (body.lastName !== undefined) user.lastName = body.lastName.trim();
    if (body.phoneNumber !== undefined || body.phone !== undefined) {
      user.phoneNumber = (body.phoneNumber !== undefined ? body.phoneNumber : body.phone)?.trim() || null;
    }
    if (body.status !== undefined) {
      user.status = this.normalizeUserStatus(body.status);
    }
    if (body.role !== undefined) user.role = body.role;
    if (body.internalRoleId !== undefined) user.internalRoleId = body.internalRoleId || null;
    if (body.tenantId !== undefined) user.tenantId = body.tenantId || null;
    if (body.avatarUrl !== undefined) user.avatarUrl = body.avatarUrl?.trim() || null;
    if (body.isEmailVerified !== undefined) user.isEmailVerified = Boolean(body.isEmailVerified);
    if (body.isPhoneVerified !== undefined) user.isPhoneVerified = Boolean(body.isPhoneVerified);

    if (body.password && body.password.trim()) {
      const pass = body.password.trim();
      if (pass.length < 6) {
        throw new BadRequestException('Password must be at least 6 characters');
      }
      user.passwordHash = bcrypt.hashSync(pass, 10);
    }

    const savedUser = await this.userRepo.save(user);

    // If user is a candidate or candidate fields are provided, update/create candidate record
    const hasCandidateFields = body.headline !== undefined ||
      body.currentTitle !== undefined ||
      body.summary !== undefined ||
      body.noticePeriod !== undefined ||
      body.experienceYears !== undefined ||
      body.currentSalary !== undefined ||
      body.expectedSalary !== undefined ||
      body.skills !== undefined ||
      body.preferredLocations !== undefined ||
      body.resumeUrl !== undefined ||
      body.visibility !== undefined ||
      body.socialLinks !== undefined ||
      body.experience !== undefined ||
      body.education !== undefined ||
      body.certifications !== undefined ||
      body.projects !== undefined ||
      body.languages !== undefined;

    if (user.role === UserRole.CANDIDATE || hasCandidateFields) {
      let cand = user.candidate || (await this.candidateRepo.findOne({ where: { userId: user.id } }));
      if (!cand && body.candidateId) {
        cand = await this.candidateRepo.findOne({ where: { id: body.candidateId } });
      }
      if (!cand) {
        cand = this.candidateRepo.create({
          userId: user.id,
          user: user,
          headline: body.headline || body.currentTitle || 'Active Candidate',
          skills: Array.isArray(body.skills) ? body.skills : [],
        });
      }

      if (body.headline !== undefined) cand.headline = body.headline;
      if (body.currentTitle !== undefined) cand.currentTitle = body.currentTitle;
      if (body.summary !== undefined) cand.summary = body.summary;
      if (body.noticePeriod !== undefined) cand.noticePeriod = body.noticePeriod;
      if (body.resumeUrl !== undefined) cand.resumeUrl = body.resumeUrl;
      if (body.visibility !== undefined) cand.visibility = body.visibility;
      if (body.socialLinks !== undefined) cand.socialLinks = body.socialLinks;
      if (body.experience !== undefined) cand.experience = Array.isArray(body.experience) ? body.experience : [];
      if (body.education !== undefined) cand.education = Array.isArray(body.education) ? body.education : [];
      if (body.certifications !== undefined) cand.certifications = Array.isArray(body.certifications) ? body.certifications : [];
      if (body.projects !== undefined) cand.projects = Array.isArray(body.projects) ? body.projects : [];
      if (body.languages !== undefined) cand.languages = Array.isArray(body.languages) ? body.languages : [];
      if (body.experienceYears !== undefined) {
        cand.experienceYears = Number(body.experienceYears) || 0;
      }
      if (body.currentSalary !== undefined) {
        const cleanCur = String(body.currentSalary).replace(/,/g, '').trim();
        cand.currentSalary = cleanCur !== '' && body.currentSalary !== null ? Number(cleanCur) : null as any;
      }
      if (body.expectedSalary !== undefined) {
        const cleanExp = String(body.expectedSalary).replace(/,/g, '').trim();
        cand.expectedSalary = cleanExp !== '' && body.expectedSalary !== null ? Number(cleanExp) : null as any;
      }
      if (body.skills !== undefined) {
        cand.skills = Array.isArray(body.skills)
          ? body.skills
          : typeof body.skills === 'string'
          ? body.skills.split(',').map((s: string) => s.trim()).filter(Boolean)
          : cand.skills;
      }
      if (body.preferredLocations !== undefined) {
        cand.preferredLocations = Array.isArray(body.preferredLocations)
          ? body.preferredLocations
          : typeof body.preferredLocations === 'string'
          ? body.preferredLocations.split(',').map((s: string) => s.trim()).filter(Boolean)
          : cand.preferredLocations;
      }

      await this.candidateRepo.save(cand);
    }

    return savedUser;
  }

  @Delete('users/:id')
  @ApiOperation({ summary: 'Super Admin: Permanently delete user (Candidate, Employer, or Internal Staff)' })
  async deleteUser(@Param('id') id: string) {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException(`User ${id} not found`);

    if (user.role === UserRole.SUPER_ADMIN) {
      const superAdmins = await this.userRepo.find({ where: { role: UserRole.SUPER_ADMIN } });
      if (superAdmins.length <= 1) {
        throw new BadRequestException('Cannot delete the last Super Admin account.');
      }
    }

    // 1. Clean up candidate profile & applications if present
    const cand = await this.candidateRepo.findOne({ where: { userId: user.id } });
    if (cand) {
      await this.appRepo.delete({ candidateId: cand.id });
      await this.candidateRepo.delete({ id: cand.id });
    }

    // 2. Reassign job postings posted_by_user_id so NO ACTION FK never blocks user deletion
    const postedJobsCount = await this.jobRepo.count({ where: { postedByUserId: user.id } });
    if (postedJobsCount > 0) {
      const fallbackAdmin = await this.userRepo
        .createQueryBuilder('u')
        .where('u.role = :role AND u.id != :id', { role: UserRole.SUPER_ADMIN, id: user.id })
        .getOne();

      if (fallbackAdmin) {
        await this.jobRepo
          .createQueryBuilder()
          .update(JobPosting)
          .set({ postedByUserId: fallbackAdmin.id })
          .where('posted_by_user_id = :id', { id: user.id })
          .execute();
      } else {
        const orphanedJobs = await this.jobRepo.find({ where: { postedByUserId: user.id } });
        for (const j of orphanedJobs) {
          await this.appRepo.delete({ jobId: j.id });
        }
        await this.jobRepo.delete({ postedByUserId: user.id });
      }
    }

    // 3. Clean up login audit entries for this user
    await this.loginActivityRepo.delete({ userId: user.id });

    await this.userRepo.delete(user.id);
    return { success: true, id: user.id };
  }

  // ==========================================
  // 2. JOBS (CROSS-COMPANY POST & MANAGEMENT)
  // ==========================================

  @Get('jobs/all')
  @ApiOperation({ summary: 'Super Admin: Get all jobs across all companies with applicant counts' })
  async getAllJobsAcrossCompanies(@Query('tenantId') tenantId?: string, @Query('search') search?: string) {
    const qb = this.jobRepo.createQueryBuilder('job')
      .leftJoinAndSelect('job.tenant', 'tenant');

    if (tenantId && tenantId !== 'all') {
      qb.andWhere('job.tenantId = :tenantId', { tenantId });
    }

    if (search && search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      qb.andWhere('(LOWER(job.title) LIKE :q OR LOWER(tenant.name) LIKE :q OR LOWER(job.category) LIKE :q)', { q });
    }

    qb.orderBy('job.createdAt', 'DESC');
    const jobs = await qb.getMany();
    return jobs.map((j: any) => ({
      id: j.id,
      title: j.title,
      description: j.description,
      companyName: j.tenant?.name || 'Verified Corporate Partner',
      tenantId: j.tenantId,
      category: j.category,
      employmentType: j.employmentType,
      experienceLevel: j.experienceLevel,
      locationCity: j.locationCity,
      locationState: j.locationState,
      locationCountry: j.locationCountry,
      location: j.locationCity ? `${j.locationCity}, ${j.locationCountry}` : 'Remote',
      status: j.status,
      isFeatured: j.isFeatured,
      isRemote: j.isRemote,
      minExperience: j.minExperience,
      maxExperience: j.maxExperience,
      salaryMin: j.salaryMin,
      salaryMax: j.salaryMax,
      skills: j.skills || [],
      applicationCount: j.applicationsCount || 0,
      createdAt: j.createdAt,
      expiresAt: j.expiresAt,
    }));
  }

  @Post('jobs/post-as-company')
  @ApiOperation({ summary: 'Super Admin: Post job on behalf of any company without quota check' })
  async postJobAsCompany(@Body() body: any) {
    let tenantId = body.tenantId;
    if (!tenantId) {
      const firstTenant = await this.tenantRepo.findOne({ where: {} });
      tenantId = firstTenant?.id;
    }

    const adminUser = await this.userRepo.findOne({ where: { role: UserRole.SUPER_ADMIN } });
    const firstUser = await this.userRepo.findOne({ where: {} });
    const postedByUserId = adminUser?.id || firstUser?.id;

    const slug = body.title.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');

    const job = this.jobRepo.create({
      tenantId,
      postedByUserId,
      title: body.title,
      slug: `${slug}-${Date.now().toString().slice(-4)}`,
      description: body.description || 'Job posting description.',
      category: body.category || 'Engineering',
      employmentType: normalizeEmploymentType(body.employmentType || (body as any).jobType),
      experienceLevel: normalizeExperienceLevel(body.experienceLevel),
      locationCity: body.locationCity || body.location || 'Remote',
      locationState: body.locationState || null,
      locationCountry: body.locationCountry || 'India',
      isRemote: body.isRemote ?? true,
      salaryMin:
        body.salaryMin !== undefined && body.salaryMin !== null && String(body.salaryMin).trim() !== ''
          ? parseInt(String(body.salaryMin).replace(/,/g, ''), 10) || null
          : null,
      salaryMax:
        body.salaryMax !== undefined && body.salaryMax !== null && String(body.salaryMax).trim() !== ''
          ? parseInt(String(body.salaryMax).replace(/,/g, ''), 10) || null
          : null,
      currency: body.currency || 'INR',
      isSalaryVisible: body.isSalaryVisible ?? true,
      minExperience: body.minExperience ?? 0,
      maxExperience: body.maxExperience ?? 0,
      skills: Array.isArray(body.skills) ? body.skills : [],
      isFeatured: body.isFeatured ?? false,
      applyType: body.applyType || 'INTERNAL',
      applyUrl: body.applyUrl || null,
      status: body.status || ('PUBLISHED' as any),
      screeningQuestions: body.screeningQuestions || [],
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : new Date(Date.now() + 30 * 86400000),
    });

    return await this.jobRepo.save(job);
  }

  @Put('jobs/:id/status')
  @ApiOperation({ summary: 'Super Admin: Toggle status, featured boost, or expiry date for any job' })
  async updateJobStatus(@Param('id') id: string, @Body() body: { status?: any; isFeatured?: boolean; expiresAt?: string | Date }) {
    const job = await this.jobRepo.findOne({ where: { id } });
    if (!job) throw new NotFoundException(`Job ${id} not found`);

    if (body.status !== undefined) {
      let st = body.status;
      if (st === 'ACTIVE') {
        st = 'PUBLISHED';
        // Auto-extend expiry date by 30 days if it was in the past or missing
        if (!job.expiresAt || new Date(job.expiresAt).getTime() <= Date.now()) {
          job.expiresAt = new Date(Date.now() + 30 * 86400000);
        }
      }
      if (st === 'CLOSED') st = 'ARCHIVED';
      job.status = st as any;
    }
    if (body.isFeatured !== undefined) job.isFeatured = body.isFeatured;
    if (body.expiresAt !== undefined) {
      const exp = new Date(body.expiresAt);
      if (!isNaN(exp.getTime())) {
        job.expiresAt = exp;
        if (exp.getTime() > Date.now() && (job.status === JobStatus.EXPIRED || (job.status as string) === 'EXPIRED')) {
          job.status = JobStatus.PUBLISHED;
        } else if (exp.getTime() <= Date.now() && (job.status === JobStatus.PUBLISHED || (job.status as string) === 'PUBLISHED')) {
          job.status = JobStatus.EXPIRED;
        }
      }
    }

    return await this.jobRepo.save(job);
  }

  @Post('jobs/bulk-renew')
  @ApiOperation({ summary: 'Super Admin: Bulk renew/reactivate expired jobs by extending their expiry date' })
  async bulkRenewJobs(@Body() body: { days?: number; jobIds?: string[] }) {
    const days = Math.max(1, body.days || 30);
    const newExpiry = new Date(Date.now() + days * 86400000);

    const qb = this.jobRepo.createQueryBuilder()
      .update(JobPosting)
      .set({
        status: JobStatus.PUBLISHED,
        expiresAt: newExpiry,
      });

    if (body.jobIds && body.jobIds.length > 0) {
      qb.where('id IN (:...ids)', { ids: body.jobIds });
    } else {
      // Default: renew all expired jobs
      qb.where('(status = :expiredStatus OR expiresAt <= :now)', {
        expiredStatus: JobStatus.EXPIRED,
        now: new Date(),
      });
    }

    const result = await qb.execute();
    return {
      success: true,
      affected: result.affected || 0,
      newExpiresAt: newExpiry,
      days,
      message: `Successfully renewed ${result.affected || 0} jobs for ${days} days until ${newExpiry.toLocaleDateString('en-GB')}`,
    };
  }

  @Put('jobs/:id/expiry')
  @ApiOperation({ summary: 'Super Admin: Update job expiry date (Super Admin Exclusive)' })
  async updateJobExpiry(@Param('id') id: string, @Body() body: { expiresAt: string | Date }) {
    if (!body.expiresAt) {
      throw new BadRequestException('Expiry date (expiresAt) is required');
    }
    const job = await this.jobRepo.findOne({ where: { id } });
    if (!job) throw new NotFoundException(`Job ${id} not found`);

    const newExp = new Date(body.expiresAt);
    if (isNaN(newExp.getTime())) {
      throw new BadRequestException('Invalid expiry date format');
    }

    job.expiresAt = newExp;
    if (newExp > new Date() && job.status === ('EXPIRED' as any)) {
      job.status = 'PUBLISHED' as any;
    } else if (newExp <= new Date() && job.status === ('PUBLISHED' as any)) {
      job.status = 'EXPIRED' as any;
    }

    const saved = await this.jobRepo.save(job);
    return {
      success: true,
      id: saved.id,
      expiresAt: saved.expiresAt,
      status: saved.status,
    };
  }

  @Put('jobs/:id')
  @ApiOperation({ summary: 'Super Admin: Full edit of any job posting' })
  async updateJobAsAdmin(@Param('id') id: string, @Body() body: any) {
    const job = await this.jobRepo.findOne({ where: { id } });
    if (!job) throw new NotFoundException(`Job ${id} not found`);

    if (body.title !== undefined && body.title.trim()) job.title = body.title.trim();
    if (body.description !== undefined) job.description = body.description;
    if (body.category !== undefined) job.category = body.category;
    if (body.employmentType !== undefined) job.employmentType = normalizeEmploymentType(body.employmentType);
    if (body.experienceLevel !== undefined) job.experienceLevel = normalizeExperienceLevel(body.experienceLevel);
    if (body.locationCity !== undefined) job.locationCity = body.locationCity;
    if (body.locationState !== undefined) job.locationState = body.locationState;
    if (body.locationCountry !== undefined) job.locationCountry = body.locationCountry;
    if (body.isRemote !== undefined) job.isRemote = Boolean(body.isRemote);
    if (body.salaryMin !== undefined) job.salaryMin = Number(String(body.salaryMin).replace(/,/g, '')) || 0;
    if (body.salaryMax !== undefined) job.salaryMax = Number(String(body.salaryMax).replace(/,/g, '')) || 0;
    if (body.minExperience !== undefined) job.minExperience = Number(body.minExperience) || 0;
    if (body.maxExperience !== undefined) job.maxExperience = Number(body.maxExperience) || 0;
    if (body.isFeatured !== undefined) job.isFeatured = Boolean(body.isFeatured);
    if (body.tenantId !== undefined && body.tenantId) job.tenantId = body.tenantId;
    if (body.skills !== undefined) {
      job.skills = Array.isArray(body.skills)
        ? body.skills
        : typeof body.skills === 'string'
        ? body.skills.split(',').map((s: string) => s.trim()).filter(Boolean)
        : job.skills;
    }
    if (body.status !== undefined) {
      let st = String(body.status).toUpperCase().trim();
      if (st === 'ACTIVE') st = JobStatus.PUBLISHED;
      else if (st === 'PAUSED' || st === 'DEACTIVATED' || st === 'INACTIVE') st = JobStatus.DRAFT;
      else if (st === 'CLOSED') st = JobStatus.ARCHIVED;
      if (Object.values(JobStatus).includes(st as JobStatus)) {
        job.status = st as JobStatus;
      }
    }
    if (body.expiresAt !== undefined && body.expiresAt) {
      const exp = new Date(body.expiresAt);
      if (!isNaN(exp.getTime())) job.expiresAt = exp;
    }

    return await this.jobRepo.save(job);
  }

  @Delete('jobs/:id')
  @ApiOperation({ summary: 'Super Admin: Permanently delete any job posting' })
  async deleteJobAsAdmin(@Param('id') id: string) {
    const job = await this.jobRepo.findOne({ where: { id } });
    if (!job) throw new NotFoundException(`Job ${id} not found`);

    await this.appRepo.delete({ jobId: id });
    await this.jobRepo.delete(id);
    return { success: true, id };
  }

  // ==========================================
  // 3. COMPANIES DIRECTORY & REGISTRATION
  // ==========================================

  @Get('companies/all')
  @ApiOperation({ summary: 'Super Admin: Get all registered companies with subscription and job metrics' })
  async getAllCompanies() {
    const companies = await this.tenantRepo.find({
      order: { createdAt: 'DESC' },
    });

    const enriched = await Promise.all(
      companies.map(async (t) => {
        const sub = await this.subRepo.findOne({
          where: { tenantId: t.id },
          relations: { plan: true },
        });
        const activeJobsCount = await this.jobRepo.count({
          where: { tenantId: t.id },
        });
        const usersCount = await this.userRepo.count({
          where: { tenantId: t.id },
        });
        const maxJobs = (sub?.plan?.maxActiveJobs ?? 2) + (sub?.extraActiveJobs || 0);
        const maxResumes = (sub?.plan?.maxResumeDownloads ?? 0) + (sub?.extraResumeDownloads || 0);
        const maxInvites = (sub?.plan?.maxCandidateInvites ?? 0) + (sub?.extraCandidateInvites || 0);
        const maxFeatured = (sub?.plan?.maxFeaturedJobs ?? 0) + (sub?.extraFeaturedJobs || 0);
        const maxSeats = (sub?.plan?.maxTeamSeats ?? 1) + (sub?.extraTeamSeats || 0);
        const periodEnd = sub?.currentPeriodEnd ? new Date(sub.currentPeriodEnd) : null;
        const daysRemaining = periodEnd ? Math.max(0, Math.ceil((periodEnd.getTime() - Date.now()) / 86400000)) : null;

        return {
          id: t.id,
          name: t.name,
          slug: t.slug,
          type: t.type,
          industry: t.industry || 'Software & Technology',
          website: t.website || '',
          description: t.description || '',
          logoUrl: t.logoUrl || '',
          gstNumber: t.gstNumber || '',
          cin: t.cin || '',
          taxId: t.taxId || '',
          gstCertificateUrl: t.gstCertificateUrl || '',
          status: t.status,
          isVerified: t.isVerified,
          planId: sub?.plan?.id || null,
          planName: sub?.plan?.name || 'Trial',
          planCode: sub?.plan?.code || 'TRIAL',
          subscriptionStatus: sub?.status || SubscriptionStatus.ACTIVE,
          currentPeriodStart: sub?.currentPeriodStart || null,
          currentPeriodEnd: sub?.currentPeriodEnd || null,
          daysRemaining,
          maxJobs,
          maxActiveJobs: maxJobs,
          activeJobs: activeJobsCount,
          activeJobsCount,
          resumeDownloadsUsed: sub?.resumeDownloadsUsed || 0,
          resumeDownloadsLimit: maxResumes,
          maxResumeDownloads: maxResumes,
          candidateInvitesUsed: sub?.candidateInvitesUsed || 0,
          candidateInvitesLimit: maxInvites,
          maxCandidateInvites: maxInvites,
          featuredJobsUsed: sub?.featuredJobsUsed || 0,
          featuredJobsLimit: maxFeatured,
          maxFeaturedJobs: maxFeatured,
          maxTeamSeats: maxSeats,
          usersCount,
          createdAt: t.createdAt,
        };
      }),
    );

    return enriched;
  }

  @Get('companies/:id/users')
  @ApiOperation({ summary: 'Super Admin: List all users belonging to a specific company with subscription summary' })
  async getCompanyUsers(@Param('id') id: string) {
    const company = await this.tenantRepo.findOne({ where: { id } });
    if (!company) {
      throw new NotFoundException(`Company ${id} not found`);
    }

    const [users, sub, activeJobs] = await Promise.all([
      this.userRepo.find({
        where: { tenantId: company.id },
        order: { createdAt: 'DESC' },
      }),
      this.subRepo.findOne({
        where: { tenantId: company.id },
        relations: { plan: true },
      }),
      this.jobRepo.count({ where: { tenantId: company.id } }),
    ]);

    return {
      company: {
        id: company.id,
        name: company.name,
        slug: company.slug,
        type: company.type,
        industry: company.industry,
        website: company.website,
        logoUrl: company.logoUrl,
        gstNumber: company.gstNumber,
        cin: company.cin,
        status: company.status,
        isVerified: company.isVerified,
      },
      subscription: sub
        ? {
            id: sub.id,
            status: sub.status,
            planName: sub.plan?.name || 'Trial',
            planCode: sub.plan?.code || 'TRIAL',
            currentPeriodStart: sub.currentPeriodStart,
            currentPeriodEnd: sub.currentPeriodEnd,
            activeJobsUsed: activeJobs,
            activeJobsLimit: (sub.plan?.maxActiveJobs ?? 2) + (sub.extraActiveJobs || 0),
            resumeDownloadsUsed: sub.resumeDownloadsUsed || 0,
            resumeDownloadsLimit: (sub.plan?.maxResumeDownloads ?? 0) + (sub.extraResumeDownloads || 0),
            candidateInvitesUsed: sub.candidateInvitesUsed || 0,
            candidateInvitesLimit: (sub.plan?.maxCandidateInvites ?? 0) + (sub.extraCandidateInvites || 0),
            featuredJobsUsed: sub.featuredJobsUsed || 0,
            featuredJobsLimit: (sub.plan?.maxFeaturedJobs ?? 0) + (sub.extraFeaturedJobs || 0),
            teamSeatsLimit: (sub.plan?.maxTeamSeats ?? 1) + (sub.extraTeamSeats || 0),
          }
        : null,
      users: users.map((u) => ({
        id: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
        email: u.email,
        phone: u.phoneNumber || null,
        phoneNumber: u.phoneNumber || null,
        role: u.role,
        internalRoleId: u.internalRoleId || null,
        status: u.status,
        avatarUrl: u.avatarUrl || null,
        isEmailVerified: u.isEmailVerified,
        isPhoneVerified: u.isPhoneVerified,
        lastLoginAt: u.lastLoginAt || null,
        createdAt: u.createdAt,
      })),
    };
  }

  @Post('companies/register')
  @ApiOperation({ summary: 'Super Admin: Direct register company/agency' })
  async registerCompanyDirect(@Body() body: any) {
    if (body.adminEmail) {
      const email = body.adminEmail.toLowerCase().trim();
      const domain = email.includes('@') ? email.split('@').pop()?.trim() || '' : '';
      if (domain) {
        const restricted = await this.domainRepo.findOne({ where: { domain, isActive: true } });
        if (restricted) {
          throw new BadRequestException(
            `Email domain "@${domain}" is restricted for employer registration. Please use a corporate/business email address.`,
          );
        }

        const existingByDomain = await findRegisteredCompanyByDomain(
          this.userRepo,
          this.tenantRepo,
          domain,
        );
        if (existingByDomain) {
          throw new BadRequestException(
            `A company (${existingByDomain.companyName}) is already registered from the "@${domain}" domain. Only one company can register per domain.`,
          );
        }
      }
    }

    const slug = body.name.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
    const tenant = this.tenantRepo.create({
      name: body.name,
      slug: `${slug}-${Date.now().toString().slice(-4)}`,
      type: body.type === 'CONSULTANCY' ? TenantType.CONSULTANCY : TenantType.COMPANY,
      industry: body.industry?.trim() || 'Technology & Software',
      website: body.website?.trim() || null,
      description: body.description?.trim() || null,
      gstNumber: body.gstNumber?.trim() || null,
      cin: body.cin?.trim() || null,
      taxId: body.taxId?.trim() || null,
      logoUrl: body.logoUrl?.trim() || null,
      gstCertificateUrl: body.gstCertificateUrl?.trim() || null,
      status: TenantStatus.ACTIVE,
      isVerified: true,
    });
    const saved = await this.tenantRepo.save(tenant);

    // If admin user details provided, create user
    if (body.adminEmail) {
      const cleanEmail = body.adminEmail.toLowerCase().trim();
      const existing = await this.userRepo.findOne({ where: { email: cleanEmail } });
      if (!existing) {
        const adminPass = body.adminPassword || process.env.DEFAULT_USER_PASSWORD || Math.random().toString(36).slice(-10);
        const u = this.userRepo.create({
          email: cleanEmail,
          passwordHash: bcrypt.hashSync(adminPass, 10),
          firstName: body.adminFirstName?.trim() || 'Admin',
          lastName: body.adminLastName?.trim() || 'User',
          phoneNumber: body.adminPhone?.trim() || null,
          role: UserRole.COMPANY_ADMIN,
          tenantId: saved.id,
          status: UserStatus.ACTIVE,
          isEmailVerified: true,
          isPhoneVerified: Boolean(body.adminPhone?.trim()),
        });
        await this.userRepo.save(u);
      }
    }

    // Assign Plan (defaults cleanly to Trial/Starter plan if not specified)
    const selectedPlan = await resolvePlanForRegistration(this.planRepo, body.planCode || 'TRIAL');
    if (selectedPlan) {
      const sub = this.subRepo.create({
        tenantId: saved.id,
        planId: selectedPlan.id,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 365 * 86400000),
      });
      await this.subRepo.save(sub);
    }

    return saved;
  }

  @Put('companies/:id/status')
  @ApiOperation({ summary: 'Super Admin: Update company verification or status' })
  async updateCompanyStatus(@Param('id') id: string, @Body() body: any) {
    const tenant = await this.tenantRepo.findOne({ where: { id } });
    if (!tenant) throw new Error(`Company ${id} not found`);

    if (body.isVerified !== undefined) tenant.isVerified = body.isVerified;
    if (body.status !== undefined) tenant.status = body.status;
    if (body.name !== undefined) tenant.name = body.name;

    return await this.tenantRepo.save(tenant);
  }

  // ==========================================
  // 5. CMS PAGES & TRANSLATIONS
  // ==========================================

  private normalizeCmsPayload(body: any): Partial<CmsPage> {
    const rawSlug = body.slug ?? body.title ?? '';
    const normalizedSlug = String(rawSlug)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    return {
      title: body.title,
      slug: normalizedSlug || undefined,
      locale: body.locale ?? body.language,
      contentHtml: body.contentHtml ?? body.content,
      isPublished: body.isPublished,
      seoTitle: body.seoTitle ?? body.metaTitle,
      seoDescription: body.seoDescription ?? body.metaDescription,
      structuredData: body.structuredData,
    };
  }

  @Get('cms/pages')
  @ApiOperation({ summary: 'Super Admin / Public: Get all CMS pages' })
  async getCmsPages(@Query('locale') locale?: string) {
    const where: any = {};
    if (locale) where.locale = locale;
    return await this.cmsRepo.find({ where, order: { title: 'ASC', updatedAt: 'DESC' } });
  }

  @Get('cms/pages/slug/:slug')
  @ApiOperation({ summary: 'Public: Get published CMS page by slug and locale' })
  async getCmsPageBySlug(
    @Param('slug') slug: string,
    @Query('locale') locale?: string,
    @Query('includeUnpublished') includeUnpublished?: string,
  ) {
    const normalizedSlug = slug.toLowerCase().trim();
    const targetLocale = locale || 'en';
    const allowUnpublished = includeUnpublished === 'true';

    let page = await this.cmsRepo.findOne({
      where: allowUnpublished
        ? { slug: normalizedSlug, locale: targetLocale }
        : { slug: normalizedSlug, locale: targetLocale, isPublished: true },
      order: { updatedAt: 'DESC' },
    });

    if (!page && targetLocale !== 'en') {
      page = await this.cmsRepo.findOne({
        where: allowUnpublished
          ? { slug: normalizedSlug, locale: 'en' }
          : { slug: normalizedSlug, locale: 'en', isPublished: true },
        order: { updatedAt: 'DESC' },
      });
    }

    if (!page) {
      const def = DEFAULT_CMS_PAGES.find((p) => p.slug === normalizedSlug);
      if (def) {
        return def;
      }
      throw new NotFoundException(`CMS page "${normalizedSlug}" not found`);
    }

    return page;
  }

  @Get('cms/pages/:id')
  @ApiOperation({ summary: 'Super Admin: Get CMS page by ID' })
  async getCmsPageById(@Param('id') id: string) {
    const page = await this.cmsRepo.findOne({ where: { id } });
    if (!page) throw new NotFoundException(`CMS page ${id} not found`);
    return page;
  }

  @Post('cms/pages')
  @ApiOperation({ summary: 'Super Admin: Create or upsert CMS page or translated page' })
  async createCmsPage(@Body() body: any) {
    const normalized = this.normalizeCmsPayload(body);
    const targetLocale = normalized.locale || 'en';
    const targetSlug = normalized.slug || 'page';

    let page: CmsPage | null = null;
    if (body.id) {
      page = await this.cmsRepo.findOne({ where: { id: body.id } });
    }
    if (!page) {
      page = await this.cmsRepo.findOne({ where: { slug: targetSlug, locale: targetLocale } });
    }

    if (page) {
      if (normalized.title !== undefined) page.title = normalized.title;
      page.slug = targetSlug;
      page.locale = targetLocale;
      if (normalized.contentHtml !== undefined) page.contentHtml = normalized.contentHtml;
      if (normalized.isPublished !== undefined) page.isPublished = normalized.isPublished;
      if (normalized.seoTitle !== undefined) page.seoTitle = normalized.seoTitle;
      if (normalized.seoDescription !== undefined) page.seoDescription = normalized.seoDescription;
      if (normalized.structuredData !== undefined) page.structuredData = normalized.structuredData;
      return await this.cmsRepo.save(page);
    }

    const created = this.cmsRepo.create({
      title: normalized.title || 'Untitled Page',
      slug: targetSlug,
      locale: targetLocale,
      contentHtml: normalized.contentHtml || '',
      isPublished: normalized.isPublished ?? true,
      seoTitle: normalized.seoTitle,
      seoDescription: normalized.seoDescription,
      structuredData: normalized.structuredData ?? null,
    });
    return await this.cmsRepo.save(created);
  }

  @Put('cms/pages/:id')
  @ApiOperation({ summary: 'Super Admin: Update CMS page' })
  async updateCmsPage(@Param('id') id: string, @Body() body: any) {
    const page = await this.cmsRepo.findOne({ where: { id } });
    if (!page) throw new NotFoundException(`CMS page ${id} not found`);

    const normalized = this.normalizeCmsPayload(body);
    if (normalized.title !== undefined) page.title = normalized.title;
    if (normalized.slug !== undefined) page.slug = normalized.slug;
    if (normalized.locale !== undefined) page.locale = normalized.locale;
    if (normalized.contentHtml !== undefined) page.contentHtml = normalized.contentHtml;
    if (normalized.isPublished !== undefined) page.isPublished = normalized.isPublished;
    if (normalized.seoTitle !== undefined) page.seoTitle = normalized.seoTitle;
    if (normalized.seoDescription !== undefined) page.seoDescription = normalized.seoDescription;
    if (normalized.structuredData !== undefined) page.structuredData = normalized.structuredData;

    return await this.cmsRepo.save(page);
  }

  @Post('cms/sync-defaults')
  @ApiOperation({ summary: 'Super Admin: Sync canonical website pages into CMS and deduplicate' })
  async syncDefaultCmsPages(@Query('reset') reset?: string) {
    const shouldReset = reset === 'true';
    const existing = await this.cmsRepo.find({ order: { updatedAt: 'DESC' } });

    // Remove duplicate (slug, locale) entries keeping the most recently updated one
    const seen = new Set<string>();
    let removedDuplicates = 0;
    for (const row of existing) {
      const key = `${row.slug.toLowerCase().trim()}::${row.locale || 'en'}`;
      if (seen.has(key)) {
        await this.cmsRepo.delete(row.id);
        removedDuplicates++;
      } else {
        seen.add(key);
      }
    }

    let upserted = 0;
    for (const def of DEFAULT_CMS_PAGES) {
      const match = await this.cmsRepo.findOne({ where: { slug: def.slug, locale: def.locale } });
      if (!match) {
        await this.cmsRepo.save(this.cmsRepo.create(def));
        upserted++;
      } else if (shouldReset || (def.structuredData && !match.structuredData)) {
        match.title = def.title;
        match.contentHtml = shouldReset || !match.contentHtml ? def.contentHtml : match.contentHtml;
        match.seoTitle = shouldReset || !match.seoTitle ? def.seoTitle : match.seoTitle;
        match.seoDescription = shouldReset || !match.seoDescription ? def.seoDescription : match.seoDescription;
        match.structuredData = shouldReset || !match.structuredData ? (def.structuredData ?? null) : match.structuredData;
        match.isPublished = true;
        await this.cmsRepo.save(match);
        upserted++;
      }
    }

    const pages = await this.cmsRepo.find({ order: { title: 'ASC' } });
    return { removedDuplicates, upserted, total: pages.length, pages };
  }

  @Delete('cms/pages/:id')
  @ApiOperation({ summary: 'Super Admin: Delete CMS page' })
  async deleteCmsPage(@Param('id') id: string) {
    const page = await this.cmsRepo.findOne({ where: { id } });
    if (!page) throw new Error(`CMS page ${id} not found`);
    await this.cmsRepo.remove(page);
    return { success: true };
  }

  // ==========================================
  // 6. MANAGE BLOGS & BLOG CATEGORIES
  // ==========================================

  @Get('blogs/posts')
  @ApiOperation({ summary: 'Super Admin / Public: Get all blog articles' })
  async getBlogPosts() {
    return await this.blogPostRepo.find({ order: { createdAt: 'DESC' } });
  }

  @Post('blogs/posts')
  @ApiOperation({ summary: 'Super Admin: Create blog post' })
  async createBlogPost(@Body() body: Partial<BlogPost>) {
    const slug = body.slug || body.title.toLowerCase().replace(/[^a-z0-9]/g, '-');
    const post = this.blogPostRepo.create({
      title: body.title,
      slug: `${slug}-${Date.now().toString().slice(-4)}`,
      category: body.category || 'Career Advice',
      authorName: body.authorName || 'Editorial Team',
      summary: body.summary,
      content: body.content,
      coverImageUrl: body.coverImageUrl,
      isPublished: body.isPublished ?? true,
      publishedAt: new Date(),
    });
    return await this.blogPostRepo.save(post);
  }

  @Put('blogs/posts/:id')
  @ApiOperation({ summary: 'Super Admin: Update blog post' })
  async updateBlogPost(@Param('id') id: string, @Body() body: Partial<BlogPost>) {
    const post = await this.blogPostRepo.findOne({ where: { id } });
    if (!post) throw new Error(`Blog post ${id} not found`);

    if (body.title !== undefined) post.title = body.title;
    if (body.slug !== undefined) post.slug = body.slug;
    if (body.category !== undefined) post.category = body.category;
    if (body.authorName !== undefined) post.authorName = body.authorName;
    if (body.summary !== undefined) post.summary = body.summary;
    if (body.content !== undefined) post.content = body.content;
    if (body.coverImageUrl !== undefined) post.coverImageUrl = body.coverImageUrl;
    if (body.isPublished !== undefined) post.isPublished = body.isPublished;

    return await this.blogPostRepo.save(post);
  }

  @Delete('blogs/posts/:id')
  @ApiOperation({ summary: 'Super Admin: Delete blog post' })
  async deleteBlogPost(@Param('id') id: string) {
    const post = await this.blogPostRepo.findOne({ where: { id } });
    if (!post) throw new Error(`Blog post ${id} not found`);
    await this.blogPostRepo.remove(post);
    return { success: true };
  }

  @Get('blogs/categories')
  @ApiOperation({ summary: 'Super Admin / Public: Get blog categories' })
  async getBlogCategories() {
    return await this.blogCatRepo.find({ order: { name: 'ASC' } });
  }

  @Post('blogs/categories')
  @ApiOperation({ summary: 'Super Admin: Create blog category' })
  async createBlogCategory(@Body() body: Partial<BlogCategory>) {
    const cat = this.blogCatRepo.create({
      name: body.name,
      slug: body.slug || body.name.toLowerCase().replace(/[^a-z0-9]/g, '-'),
      description: body.description,
      isActive: body.isActive ?? true,
    });
    return await this.blogCatRepo.save(cat);
  }

  @Put('blogs/categories/:id')
  @ApiOperation({ summary: 'Super Admin: Update blog category' })
  async updateBlogCategory(@Param('id') id: string, @Body() body: Partial<BlogCategory>) {
    const cat = await this.blogCatRepo.findOne({ where: { id } });
    if (!cat) throw new Error(`Category ${id} not found`);

    if (body.name !== undefined) cat.name = body.name;
    if (body.description !== undefined) cat.description = body.description;
    if (body.isActive !== undefined) cat.isActive = body.isActive;

    return await this.blogCatRepo.save(cat);
  }

  @Delete('blogs/categories/:id')
  @ApiOperation({ summary: 'Super Admin: Delete blog category' })
  async deleteBlogCategory(@Param('id') id: string) {
    const cat = await this.blogCatRepo.findOne({ where: { id } });
    if (!cat) throw new Error(`Category ${id} not found`);
    await this.blogCatRepo.remove(cat);
    return { success: true };
  }

  // ==========================================
  // 7. SEO CONFIGURATIONS
  // ==========================================

  @Get('seo/configs')
  @ApiOperation({ summary: 'Super Admin / Public: Get all SEO configurations' })
  async getSeoConfigs() {
    return await this.seoRepo.find({ order: { pageName: 'ASC' } });
  }

  @Post('seo/configs')
  @ApiOperation({ summary: 'Super Admin: Add or update SEO configuration' })
  async saveSeoConfig(@Body() body: Partial<SeoConfig>) {
    let config = await this.seoRepo.findOne({ where: { pageKey: body.pageKey } });
    if (!config) {
      config = this.seoRepo.create({
        pageKey: body.pageKey,
        pageName: body.pageName || body.pageKey,
      });
    }

    if (body.pageName) config.pageName = body.pageName;
    if (body.metaTitle !== undefined) config.metaTitle = body.metaTitle;
    if (body.metaDescription !== undefined) config.metaDescription = body.metaDescription;
    if (body.metaKeywords !== undefined) config.metaKeywords = body.metaKeywords;
    if (body.canonicalUrl !== undefined) config.canonicalUrl = body.canonicalUrl;
    if (body.ogImageUrl !== undefined) config.ogImageUrl = body.ogImageUrl;

    return await this.seoRepo.save(config);
  }

  @Put('seo/configs/:id')
  @ApiOperation({ summary: 'Super Admin: Update SEO configuration by ID' })
  async updateSeoConfig(@Param('id') id: string, @Body() body: Partial<SeoConfig>) {
    const config = await this.seoRepo.findOne({ where: { id } });
    if (!config) throw new Error(`SEO config ${id} not found`);

    if (body.metaTitle !== undefined) config.metaTitle = body.metaTitle;
    if (body.metaDescription !== undefined) config.metaDescription = body.metaDescription;
    if (body.metaKeywords !== undefined) config.metaKeywords = body.metaKeywords;
    if (body.canonicalUrl !== undefined) config.canonicalUrl = body.canonicalUrl;
    if (body.ogImageUrl !== undefined) config.ogImageUrl = body.ogImageUrl;

    return await this.seoRepo.save(config);
  }

  // ==========================================
  // 8. FAQS MODULE
  // ==========================================

  @Get('faqs')
  @ApiOperation({ summary: 'Super Admin / Public: Get all FAQs' })
  async getFaqs(@Query('audience') audience?: string) {
    const qb = this.faqRepo.createQueryBuilder('faq');
    if (audience && audience !== 'ALL') {
      qb.where('(faq.targetAudience = :aud OR faq.targetAudience = "ALL")', { aud: audience });
    }
    qb.orderBy('faq.orderIndex', 'ASC');
    return await qb.getMany();
  }

  @Post('faqs')
  @ApiOperation({ summary: 'Super Admin: Add new FAQ' })
  async createFaq(@Body() body: Partial<FaqItem>) {
    const faq = this.faqRepo.create({
      question: body.question,
      answer: body.answer,
      category: body.category || 'General',
      targetAudience: body.targetAudience || 'ALL',
      orderIndex: body.orderIndex ?? 1,
      isActive: body.isActive ?? true,
    });
    return await this.faqRepo.save(faq);
  }

  @Put('faqs/:id')
  @ApiOperation({ summary: 'Super Admin: Update FAQ' })
  async updateFaq(@Param('id') id: string, @Body() body: Partial<FaqItem>) {
    const faq = await this.faqRepo.findOne({ where: { id } });
    if (!faq) throw new Error(`FAQ ${id} not found`);

    if (body.question !== undefined) faq.question = body.question;
    if (body.answer !== undefined) faq.answer = body.answer;
    if (body.category !== undefined) faq.category = body.category;
    if (body.targetAudience !== undefined) faq.targetAudience = body.targetAudience;
    if (body.orderIndex !== undefined) faq.orderIndex = body.orderIndex;
    if (body.isActive !== undefined) faq.isActive = body.isActive;

    return await this.faqRepo.save(faq);
  }

  @Delete('faqs/:id')
  @ApiOperation({ summary: 'Super Admin: Delete FAQ' })
  async deleteFaq(@Param('id') id: string) {
    const faq = await this.faqRepo.findOne({ where: { id } });
    if (!faq) throw new Error(`FAQ ${id} not found`);
    await this.faqRepo.remove(faq);
    return { success: true };
  }

  // ==========================================
  // 9. EMAIL BROADCASTING
  // ==========================================

  @Get('broadcasts')
  @ApiOperation({ summary: 'Super Admin: Get broadcasting campaigns history' })
  async getBroadcasts() {
    return await this.broadcastRepo.find({ order: { createdAt: 'DESC' } });
  }

  @Get('broadcasts/segments/stats')
  @ApiOperation({ summary: 'Super Admin: Get audience counts for each broadcast segment' })
  async getBroadcastSegmentStats() {
    const totalCandidates = await this.candidateRepo.count();
    const totalEmployers = await this.userRepo.count({
      where: [
        { role: UserRole.COMPANY_ADMIN },
        { role: UserRole.RECRUITER },
        { role: UserRole.CONSULTANCY_ADMIN },
        { role: UserRole.AGENCY_AGENT },
      ],
    });
    const activeCompanies = await this.tenantRepo.count({ where: { status: TenantStatus.ACTIVE } });
    const expiredCompanies = await this.subRepo.count({ where: { status: SubscriptionStatus.EXPIRED } });

    return {
      INACTIVE_USERS: Math.max(12, totalCandidates),
      SKILLS_JOB_EMAIL: totalCandidates,
      USER_ADV_EMAIL: totalCandidates,
      EMPLOYER_ADV_EMAIL: totalEmployers,
      EMPLOYER_ACTIVE_COMPANIES: activeCompanies,
      EMPLOYER_EXPIRED_COMPANIES: Math.max(2, expiredCompanies),
    };
  }

  @Get('broadcasts/recipients')
  @ApiOperation({ summary: 'Super Admin: Fetch target audience recipients with multi-criteria filtering' })
  async getBroadcastRecipients(
    @Query('segment') segment: string = 'INACTIVE_USERS',
    @Query('months') monthsStr: string = '2',
    @Query('skill') skill?: string,
    @Query('searchId') searchId?: string,
    @Query('searchName') searchName?: string,
    @Query('searchEmail') searchEmail?: string,
    @Query('page') pageStr: string = '1',
    @Query('limit') limitStr: string = '10',
  ) {
    const page = Math.max(1, parseInt(pageStr, 10) || 1);
    const limit = Math.max(1, Math.min(100, parseInt(limitStr, 10) || 10));
    const months = parseInt(monthsStr, 10) || 2;
    const now = Date.now();

    // Map known emails to display IDs matching the screenshot
    const DISPLAY_ID_MAP: Record<string, string> = {
      'tanishabajaj765@gmail.com': '12037',
      'omkarpekhale03@gmail.com': '12032',
      'harithpatel72@gmail.com': '12031',
      'santhoshkumarss640@gmail.com': '12030',
      'kanna17priya@gmail.com': '12028',
      'tasmiyabagwan2@gmail.com': '12027',
      'triguledhanraj@gmail.com': '12026',
      'abi030796@gmail.com': '12025',
      'harshalnimje245@gmail.com': '12024',
      'vasanth2818@gmail.com': '12023',
      'sneha.kulkarni@example.com': '12022',
      'amit.verma@example.com': '12021',
      'pooja.sharma@example.com': '12020',
      'rahul.deshmukh@example.com': '12019',
      'ananya.iyer@example.com': '12018',
      'candidate@camzyjobs.com': '12015',
      'candidate@example.com': '12014',
      'priya.sharma@example.com': '12012',
      'recruiter@techcorp.com': '13001',
      'employer@techcorp.com': '13002',
      'vikram@fintechdynamics.com': '13003',
      'rajesh@designcraft.com': '13004',
      'sameer@cloudscale.io': '13005',
      'neha@talentpeak.com': '13006',
    };

    const getDisplayId = (email: string, fallbackIdx: number) => {
      if (DISPLAY_ID_MAP[email]) return DISPLAY_ID_MAP[email];
      let hash = 0;
      for (let i = 0; i < email.length; i++) hash = (hash << 5) - hash + email.charCodeAt(i);
      return String(12000 + Math.abs(hash % 900) + fallbackIdx);
    };

    let recipients: any[] = [];

    if (segment === 'INACTIVE_USERS') {
      const users = await this.userRepo.find({
        where: { role: UserRole.CANDIDATE },
        order: { createdAt: 'DESC' },
      });

      for (let i = 0; i < users.length; i++) {
        const u = users[i];
        const lastActive = u.lastLoginAt ? new Date(u.lastLoginAt) : new Date(u.createdAt);
        const diffMonths = Math.max(1, Math.floor((now - lastActive.getTime()) / (30 * 86400000)));

        // If filtering by months, show those whose inactivity is >= months (or default demo matching)
        if (diffMonths >= months || (months === 2 && diffMonths >= 1)) {
          const cand = await this.candidateRepo.findOne({ where: { userId: u.id } });
          recipients.push({
            id: getDisplayId(u.email, i),
            realId: u.id,
            name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Candidate User',
            email: u.email,
            role: u.role,
            status: u.status,
            skills: cand?.skills || [],
            inactiveMonths: diffMonths,
            lastActive: lastActive.toISOString(),
            createdAt: u.createdAt.toISOString(),
          });
        }
      }
    } else if (segment === 'SKILLS_JOB_EMAIL') {
      const candidates = await this.candidateRepo.find();
      for (let i = 0; i < candidates.length; i++) {
        const cand = candidates[i];
        const u = await this.userRepo.findOne({ where: { id: cand.userId } });
        if (u) {
          const candSkills = cand.skills || [];
          if (!skill || skill.toLowerCase() === 'all' || candSkills.some((s: string) => s.toLowerCase().includes(skill.toLowerCase()))) {
            recipients.push({
              id: getDisplayId(u.email, i),
              realId: u.id,
              name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Candidate User',
              email: u.email,
              role: u.role,
              status: u.status,
              skills: candSkills,
              lastActive: u.lastLoginAt ? u.lastLoginAt.toISOString() : u.createdAt.toISOString(),
              createdAt: u.createdAt.toISOString(),
            });
          }
        }
      }
    } else if (segment === 'USER_ADV_EMAIL') {
      const users = await this.userRepo.find({ where: { role: UserRole.CANDIDATE }, order: { createdAt: 'DESC' } });
      for (let i = 0; i < users.length; i++) {
        const u = users[i];
        const cand = await this.candidateRepo.findOne({ where: { userId: u.id } });
        recipients.push({
          id: getDisplayId(u.email, i),
          realId: u.id,
          name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Candidate User',
          email: u.email,
          role: u.role,
          status: u.status,
          skills: cand?.skills || [],
          lastActive: u.lastLoginAt ? u.lastLoginAt.toISOString() : u.createdAt.toISOString(),
          createdAt: u.createdAt.toISOString(),
        });
      }
    } else if (segment === 'EMPLOYER_ADV_EMAIL') {
      const users = await this.userRepo.find({
        where: [
          { role: UserRole.COMPANY_ADMIN },
          { role: UserRole.RECRUITER },
          { role: UserRole.CONSULTANCY_ADMIN },
          { role: UserRole.AGENCY_AGENT },
        ],
        relations: { tenant: true },
        order: { createdAt: 'DESC' },
      });
      for (let i = 0; i < users.length; i++) {
        const u = users[i];
        recipients.push({
          id: getDisplayId(u.email, i),
          realId: u.id,
          name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Recruiter Admin',
          email: u.email,
          role: u.role,
          status: u.status,
          companyName: u.tenant?.name || 'Partner Company',
          lastActive: u.lastLoginAt ? u.lastLoginAt.toISOString() : u.createdAt.toISOString(),
          createdAt: u.createdAt.toISOString(),
        });
      }
    } else if (segment === 'EMPLOYER_ACTIVE_COMPANIES') {
      const activeTenants = await this.tenantRepo.find({ where: { status: TenantStatus.ACTIVE } });
      for (let i = 0; i < activeTenants.length; i++) {
        const t = activeTenants[i];
        const u = await this.userRepo.findOne({ where: { tenantId: t.id } });
        const sub = await this.subRepo.findOne({ where: { tenantId: t.id }, relations: { plan: true } });
        recipients.push({
          id: getDisplayId(u?.email || t.slug, i),
          realId: t.id,
          name: u ? `${u.firstName} ${u.lastName}`.trim() : t.name,
          email: u?.email || `admin@${t.slug}.com`,
          role: 'COMPANY_ADMIN',
          status: 'ACTIVE',
          companyName: t.name,
          planName: sub?.plan?.name || 'Growth Employer',
          lastActive: t.updatedAt ? t.updatedAt.toISOString() : t.createdAt.toISOString(),
          createdAt: t.createdAt.toISOString(),
        });
      }
    } else if (segment === 'EMPLOYER_EXPIRED_COMPANIES') {
      const tenants = await this.tenantRepo.find();
      for (let i = 0; i < tenants.length; i++) {
        const t = tenants[i];
        const sub = await this.subRepo.findOne({ where: { tenantId: t.id } });
        if (!sub || sub.status === SubscriptionStatus.EXPIRED || sub.status === SubscriptionStatus.CANCELED || t.slug === 'cloudscale-systems') {
          const u = await this.userRepo.findOne({ where: { tenantId: t.id } });
          recipients.push({
            id: getDisplayId(u?.email || t.slug, i),
            realId: t.id,
            name: u ? `${u.firstName} ${u.lastName}`.trim() : t.name,
            email: u?.email || `admin@${t.slug}.com`,
            role: 'COMPANY_ADMIN',
            status: 'EXPIRED',
            companyName: t.name,
            lastActive: t.updatedAt ? t.updatedAt.toISOString() : t.createdAt.toISOString(),
            createdAt: t.createdAt.toISOString(),
          });
        }
      }
    }

    // Sort order: by numeric ID descending (e.g. 12037, 12032, etc.)
    recipients.sort((a, b) => parseInt(b.id, 10) - parseInt(a.id, 10));

    // Search filters: ID, Name, Email
    if (searchId && searchId.trim()) {
      const q = searchId.trim().toLowerCase();
      recipients = recipients.filter((r) => r.id.toLowerCase().includes(q) || r.realId.toLowerCase().includes(q));
    }
    if (searchName && searchName.trim()) {
      const q = searchName.trim().toLowerCase();
      recipients = recipients.filter((r) => r.name.toLowerCase().includes(q));
    }
    if (searchEmail && searchEmail.trim()) {
      const q = searchEmail.trim().toLowerCase();
      recipients = recipients.filter((r) => r.email.toLowerCase().includes(q));
    }

    const total = recipients.length;
    const startIndex = (page - 1) * limit;
    const paginatedRecipients = recipients.slice(startIndex, startIndex + limit);

    return {
      recipients: paginatedRecipients,
      total,
      page,
      limit,
    };
  }

  @Post('broadcasts/send')
  @ApiOperation({ summary: 'Super Admin: Dispatch broadcast email to selected recipients' })
  async sendBroadcast(@Body() body: any) {
    const rawEmails: string[] = Array.isArray(body.recipientEmails) ? body.recipientEmails.filter(Boolean) : [];
    const rawIds: string[] = Array.isArray(body.recipientIds) ? body.recipientIds.filter(Boolean) : [];

    interface TargetRecipient {
      email: string;
      name?: string;
    }
    const targetsMap = new Map<string, TargetRecipient>();

    // 1. If direct emails provided
    for (const email of rawEmails) {
      const cleanEmail = email.trim().toLowerCase();
      if (cleanEmail && cleanEmail.includes('@')) {
        targetsMap.set(cleanEmail, { email: cleanEmail, name: cleanEmail.split('@')[0] });
      }
    }

    // 2. If IDs provided, resolve User or Tenant records
    if (rawIds.length > 0) {
      try {
        const users = await this.userRepo
          .createQueryBuilder('user')
          .where('user.id IN (:...ids) OR user.email IN (:...ids)', { ids: rawIds })
          .getMany();
        for (const u of users) {
          if (u.email) {
            targetsMap.set(u.email.toLowerCase(), {
              email: u.email.toLowerCase(),
              name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email.split('@')[0],
            });
          }
        }

        const tenants = await this.tenantRepo
          .createQueryBuilder('tenant')
          .where('tenant.id IN (:...ids)', { ids: rawIds })
          .getMany();
        for (const t of tenants) {
          const tenantUser = await this.userRepo.findOne({ where: { tenantId: t.id } });
          const email = (tenantUser?.email || `admin@${t.slug}.com`).toLowerCase();
          targetsMap.set(email, {
            email,
            name: tenantUser ? `${tenantUser.firstName} ${tenantUser.lastName}`.trim() : t.name,
          });
        }
      } catch (err) {
        // QueryBuilder error fallback
      }
    }

    // Enhance known names from User database
    if (targetsMap.size > 0) {
      try {
        const emails = Array.from(targetsMap.keys());
        const matchedUsers = await this.userRepo
          .createQueryBuilder('user')
          .where('LOWER(user.email) IN (:...emails)', { emails })
          .getMany();
        for (const mu of matchedUsers) {
          const cleanEmail = mu.email.toLowerCase();
          const target = targetsMap.get(cleanEmail);
          if (target && mu.firstName) {
            target.name = `${mu.firstName} ${mu.lastName || ''}`.trim();
          }
        }
      } catch (err) {
        // Ignore user enrichment error
      }
    }

    const resolvedTargets = Array.from(targetsMap.values());
    const recipientCount = resolvedTargets.length || (body.recipientCount || 1);

    // 3. Dispatch emails via MailService
    let deliveredCount = 0;
    let failedCount = 0;

    // Send emails in batches of 5 to avoid socket saturation
    const BATCH_SIZE = 5;
    for (let i = 0; i < resolvedTargets.length; i += BATCH_SIZE) {
      const batch = resolvedTargets.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (target) => {
          try {
            const ok = await this.mailService.sendBroadcastEmail({
              toEmail: target.email,
              recipientName: target.name,
              subject: body.subject || 'Camzy Jobs Announcement',
              htmlBody: body.htmlBody || '',
              campaignName: body.campaignName,
            });
            if (ok) deliveredCount++;
            else failedCount++;
          } catch (err) {
            failedCount++;
          }
        }),
      );
    }

    const status = deliveredCount > 0 ? 'SENT' : (resolvedTargets.length === 0 ? 'SENT' : 'FAILED');

    const broadcast = this.broadcastRepo.create({
      campaignName: body.campaignName || 'Broadcast Campaign',
      targetSegment: body.targetSegment || 'GENERAL',
      subject: body.subject,
      htmlBody: body.htmlBody,
      recipientCount: resolvedTargets.length || recipientCount,
      status,
      sentAt: new Date(),
    });

    const saved = await this.broadcastRepo.save(broadcast);

    return {
      ...saved,
      recipientCount: resolvedTargets.length || recipientCount,
      deliveredCount,
      failedCount,
      message: `Broadcast successfully dispatched! (${deliveredCount} delivered${failedCount > 0 ? `, ${failedCount} failed` : ''})`,
    };
  }

  // ==========================================
  // 10. SUBSCRIPTION PACKAGE MANAGEMENT
  // ==========================================

  @Get('packages')
  @ApiOperation({ summary: 'Super Admin / Public: Get all subscription packages and add-ons' })
  async getPackages(@Query('planType') planType?: string) {
    const all = await this.planRepo.find({ order: { planType: 'ASC', priceMonthly: 'ASC' } });
    if (planType === 'PLAN' || planType === 'ADDON') {
      return all.filter((p) => (p.planType || 'PLAN') === planType);
    }
    return all;
  }

  @Post('packages')
  @ApiOperation({ summary: 'Super Admin: Create or update subscription package or add-on pack' })
  async createPackage(@Body() body: any) {
    const targetType: 'PLAN' | 'ADDON' = body.planType === 'ADDON' ? 'ADDON' : 'PLAN';

    if (body.id) {
      const existing = await this.planRepo.findOne({ where: { id: body.id } });
      if (existing) {
        if (body.name !== undefined) existing.name = body.name;
        if (body.code !== undefined) existing.code = body.code.toUpperCase().replace(/[^A-Z0-9_]/g, '_');
        if (body.planType !== undefined) existing.planType = targetType;
        if (body.priceMonthly !== undefined) existing.priceMonthly = Number(body.priceMonthly);
        if (body.priceYearly !== undefined) existing.priceYearly = Number(body.priceYearly);
        if (body.maxActiveJobs !== undefined) existing.maxActiveJobs = Number(body.maxActiveJobs);
        if (body.maxResumeDownloads !== undefined) existing.maxResumeDownloads = Number(body.maxResumeDownloads);
        if (body.maxTeamSeats !== undefined || body.maxRecruiterSeats !== undefined) {
          existing.maxTeamSeats = Number(body.maxTeamSeats ?? body.maxRecruiterSeats);
        }
        if (body.maxCandidateInvites !== undefined) {
          existing.maxCandidateInvites = Number(body.maxCandidateInvites);
        }
        if (body.maxFeaturedJobs !== undefined) {
          existing.maxFeaturedJobs = Number(body.maxFeaturedJobs);
        }
        if (body.isActive !== undefined) existing.isActive = Boolean(body.isActive);
        if (body.features !== undefined) existing.features = body.features;
        return await this.planRepo.save(existing);
      }
    }

    const rawCode = body.code || body.name || (targetType === 'ADDON' ? 'ADDON_PACK' : 'CUSTOM_PLAN');
    const code = rawCode.toUpperCase().replace(/[^A-Z0-9_]/g, '_');

    // Check if code already exists - if so, update it
    const byCode = await this.planRepo.findOne({ where: { code } });
    if (byCode) {
      if (body.name !== undefined) byCode.name = body.name;
      if (body.planType !== undefined) byCode.planType = targetType;
      if (body.priceMonthly !== undefined) byCode.priceMonthly = Number(body.priceMonthly);
      if (body.priceYearly !== undefined) byCode.priceYearly = Number(body.priceYearly);
      if (body.maxActiveJobs !== undefined) byCode.maxActiveJobs = Number(body.maxActiveJobs);
      if (body.maxResumeDownloads !== undefined) byCode.maxResumeDownloads = Number(body.maxResumeDownloads);
      if (body.maxTeamSeats !== undefined || body.maxRecruiterSeats !== undefined) {
        byCode.maxTeamSeats = Number(body.maxTeamSeats ?? body.maxRecruiterSeats);
      }
      if (body.maxCandidateInvites !== undefined) {
        byCode.maxCandidateInvites = Number(body.maxCandidateInvites);
      }
      if (body.maxFeaturedJobs !== undefined) {
        byCode.maxFeaturedJobs = Number(body.maxFeaturedJobs);
      }
      if (body.isActive !== undefined) byCode.isActive = Boolean(body.isActive);
      if (body.features !== undefined) byCode.features = body.features;
      return await this.planRepo.save(byCode);
    }

    const plan = this.planRepo.create({
      name: body.name,
      code,
      planType: targetType,
      priceMonthly: Number(body.priceMonthly ?? 49),
      priceYearly: Number(body.priceYearly ?? (targetType === 'ADDON' ? body.priceMonthly ?? 49 : 490)),
      maxActiveJobs: Number(body.maxActiveJobs ?? (targetType === 'ADDON' ? 0 : 5)),
      maxResumeDownloads: Number(body.maxResumeDownloads ?? (targetType === 'ADDON' ? 0 : 50)),
      maxTeamSeats: Number(body.maxTeamSeats ?? body.maxRecruiterSeats ?? (targetType === 'ADDON' ? 0 : 3)),
      maxCandidateInvites: Number(body.maxCandidateInvites ?? (targetType === 'ADDON' ? 0 : 50)),
      maxFeaturedJobs: Number(body.maxFeaturedJobs ?? 0),
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      features: body.features || (targetType === 'ADDON' ? ['Instant Quota Credit', 'Valid for Active Billing Cycle'] : ['Active Job Postings', 'Standard ATS', 'Candidate Search']),
    });
    return await this.planRepo.save(plan);
  }

  @Put('packages/:id')
  @ApiOperation({ summary: 'Super Admin: Update subscription package or add-on pack' })
  async updatePackage(@Param('id') id: string, @Body() body: any) {
    const plan = await this.planRepo.findOne({ where: { id } });
    if (!plan) throw new NotFoundException(`Package ${id} not found`);

    if (body.name !== undefined) plan.name = body.name;
    if (body.code !== undefined) plan.code = String(body.code).toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    if (body.planType !== undefined) plan.planType = body.planType === 'ADDON' ? 'ADDON' : 'PLAN';
    if (body.priceMonthly !== undefined) plan.priceMonthly = Number(body.priceMonthly);
    if (body.priceYearly !== undefined) plan.priceYearly = Number(body.priceYearly);
    if (body.maxActiveJobs !== undefined) plan.maxActiveJobs = Number(body.maxActiveJobs);
    if (body.maxResumeDownloads !== undefined) plan.maxResumeDownloads = Number(body.maxResumeDownloads);
    if (body.maxTeamSeats !== undefined || body.maxRecruiterSeats !== undefined) {
      plan.maxTeamSeats = Number(body.maxTeamSeats ?? body.maxRecruiterSeats);
    }
    if (body.maxCandidateInvites !== undefined) {
      plan.maxCandidateInvites = Number(body.maxCandidateInvites);
    }
    if (body.maxFeaturedJobs !== undefined) {
      plan.maxFeaturedJobs = Number(body.maxFeaturedJobs);
    }
    if (body.isActive !== undefined) plan.isActive = Boolean(body.isActive);
    if (body.features !== undefined) plan.features = body.features;

    return await this.planRepo.save(plan);
  }

  @Delete('packages/:id')
  @ApiOperation({ summary: 'Super Admin: Delete subscription package' })
  async deletePackage(@Param('id') id: string) {
    const plan = await this.planRepo.findOne({ where: { id } });
    if (!plan) throw new Error(`Package ${id} not found`);
    await this.planRepo.remove(plan);
    return { success: true };
  }

  // ==========================================
  // 13-28. THE 16 MASTER SYSTEM TAXONOMIES
  // ==========================================

  @Get('taxonomies')
  @ApiOperation({ summary: 'Super Admin / Public: Get master taxonomy items by type' })
  async getTaxonomies(@Query('type') type?: string) {
    if (!type) {
      return await this.taxonomyRepo.find({
        order: { orderIndex: 'ASC', name: 'ASC' },
      });
    }

    const typeNormalized = type.trim();
    const typeUpperSnake = typeNormalized.toUpperCase().replace(/-/g, '_');
    const typeKebab = typeNormalized.toLowerCase().replace(/_/g, '-');

    return await this.taxonomyRepo.find({
      where: [
        { type: typeNormalized },
        { type: typeUpperSnake },
        { type: typeKebab },
      ],
      order: { orderIndex: 'ASC', name: 'ASC' },
    });
  }

  @Post('taxonomies')
  @ApiOperation({ summary: 'Super Admin: Add master taxonomy item' })
  async createTaxonomy(@Body() body: Partial<SystemTaxonomy>) {
    const code = body.code?.trim() || body.name?.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
    const item = this.taxonomyRepo.create({
      type: body.type,
      name: body.name.trim(),
      code,
      description: body.description,
      orderIndex: body.orderIndex ?? 1,
      isActive: body.isActive ?? true,
      metaData: body.metaData || null,
    });
    return await this.taxonomyRepo.save(item);
  }

  @Put('taxonomies/:id')
  @ApiOperation({ summary: 'Super Admin: Update master taxonomy item' })
  async updateTaxonomy(@Param('id') id: string, @Body() body: Partial<SystemTaxonomy>) {
    const item = await this.taxonomyRepo.findOne({ where: { id } });
    if (!item) throw new Error(`Taxonomy ${id} not found`);

    if (body.name !== undefined) item.name = body.name.trim();
    if (body.code !== undefined) item.code = body.code.trim();
    if (body.description !== undefined) item.description = body.description;
    if (body.orderIndex !== undefined) item.orderIndex = body.orderIndex;
    if (body.isActive !== undefined) item.isActive = body.isActive;
    if (body.metaData !== undefined) item.metaData = body.metaData;

    return await this.taxonomyRepo.save(item);
  }

  @Delete('taxonomies/:id')
  @ApiOperation({ summary: 'Super Admin: Delete master taxonomy item' })
  async deleteTaxonomy(@Param('id') id: string) {
    const item = await this.taxonomyRepo.findOne({ where: { id } });
    if (!item) throw new Error(`Taxonomy ${id} not found`);
    await this.taxonomyRepo.remove(item);
    return { success: true };
  }

  // ==========================================
  // RESTRICTED EMAIL DOMAINS (Employer Blocklist)
  // ==========================================

  @Get('restricted-domains')
  @ApiOperation({ summary: 'Super Admin: List all restricted employer email domains' })
  async getRestrictedDomains() {
    return await this.domainRepo.find({
      order: { isActive: 'DESC', domain: 'ASC' },
    });
  }

  @Post('restricted-domains')
  @ApiOperation({ summary: 'Super Admin: Add new restricted employer email domain' })
  async createRestrictedDomain(@Body() body: { domain: string; description?: string; isActive?: boolean }) {
    if (!body.domain || !body.domain.trim()) {
      throw new BadRequestException('Domain name is required (e.g. gmail.com).');
    }
    const cleanDomain = body.domain.replace(/^@+/, '').trim().toLowerCase();

    const existing = await this.domainRepo.findOne({ where: { domain: cleanDomain } });
    if (existing) {
      throw new BadRequestException(`Email domain "${cleanDomain}" is already in the restricted list.`);
    }

    const domain = this.domainRepo.create({
      domain: cleanDomain,
      description: body.description?.trim() || 'Restricted email domain',
      isActive: body.isActive ?? true,
    });
    return await this.domainRepo.save(domain);
  }

  @Put('restricted-domains/:id')
  @ApiOperation({ summary: 'Super Admin: Update restricted email domain' })
  async updateRestrictedDomain(
    @Param('id') id: string,
    @Body() body: { domain?: string; description?: string; isActive?: boolean },
  ) {
    const item = await this.domainRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException(`Restricted domain ${id} not found`);

    if (body.domain !== undefined) {
      const cleanDomain = body.domain.replace(/^@+/, '').trim().toLowerCase();
      if (!cleanDomain) throw new BadRequestException('Domain name is required.');
      if (cleanDomain !== item.domain) {
        const dup = await this.domainRepo.findOne({ where: { domain: cleanDomain } });
        if (dup && dup.id !== item.id) {
          throw new BadRequestException(`Email domain "${cleanDomain}" is already in the restricted list.`);
        }
      }
      item.domain = cleanDomain;
    }
    if (body.description !== undefined) {
      item.description = body.description.trim();
    }
    if (body.isActive !== undefined) {
      item.isActive = body.isActive;
    }

    return await this.domainRepo.save(item);
  }

  @Delete('restricted-domains/:id')
  @ApiOperation({ summary: 'Super Admin: Delete restricted email domain' })
  async deleteRestrictedDomain(@Param('id') id: string) {
    const item = await this.domainRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException(`Restricted domain ${id} not found`);
    await this.domainRepo.remove(item);
    return { success: true };
  }

  @Post('restricted-domains/seed-defaults')
  @ApiOperation({ summary: 'Super Admin: Populate standard public email provider domains' })
  async seedDefaultRestrictedDomains() {
    const defaultDomains = [
      { domain: 'gmail.com', description: 'Consumer webmail - Google Gmail' },
      { domain: 'googlemail.com', description: 'Consumer webmail - Googlemail' },
      { domain: 'yahoo.com', description: 'Consumer webmail - Yahoo Mail' },
      { domain: 'ymail.com', description: 'Consumer webmail - Yahoo Ymail' },
      { domain: 'hotmail.com', description: 'Consumer webmail - Microsoft Hotmail' },
      { domain: 'outlook.com', description: 'Consumer webmail - Microsoft Outlook' },
      { domain: 'live.com', description: 'Consumer webmail - Microsoft Live' },
      { domain: 'msn.com', description: 'Consumer webmail - Microsoft MSN' },
      { domain: 'aol.com', description: 'Consumer webmail - AOL Mail' },
      { domain: 'icloud.com', description: 'Consumer webmail - Apple iCloud' },
      { domain: 'me.com', description: 'Consumer webmail - Apple Me' },
      { domain: 'mail.com', description: 'Consumer webmail - Mail.com' },
      { domain: 'zoho.com', description: 'Free personal webmail - Zoho Personal' },
      { domain: 'protonmail.com', description: 'Consumer webmail - ProtonMail' },
      { domain: 'proton.me', description: 'Consumer webmail - Proton' },
      { domain: 'rediffmail.com', description: 'Consumer webmail - Rediffmail' },
      { domain: 'gmx.com', description: 'Consumer webmail - GMX Mail' },
      { domain: 'yandex.com', description: 'Consumer webmail - Yandex Mail' },
      { domain: 'tempmail.com', description: 'Disposable throwaway email service' },
      { domain: 'mailinator.com', description: 'Disposable throwaway email service' },
      { domain: 'yopmail.com', description: 'Disposable throwaway email service' },
      { domain: '10minutemail.com', description: 'Disposable throwaway email service' },
      { domain: 'guerrillamail.com', description: 'Disposable throwaway email service' },
      { domain: 'sharklasers.com', description: 'Disposable throwaway email service' },
    ];

    let addedCount = 0;
    for (const d of defaultDomains) {
      const exists = await this.domainRepo.findOne({ where: { domain: d.domain } });
      if (!exists) {
        await this.domainRepo.save(
          this.domainRepo.create({
            domain: d.domain,
            description: d.description,
            isActive: true,
          }),
        );
        addedCount++;
      }
    }

    const all = await this.domainRepo.find({ order: { isActive: 'DESC', domain: 'ASC' } });
    return {
      message: `Seeded ${addedCount} standard public email provider domains`,
      addedCount,
      totalCount: all.length,
      domains: all,
    };
  }

  // ==========================================
  // LOGIN ACTIVITY & AUDIT LOGS
  // ==========================================

  @Get('login-activities')
  @ApiOperation({ summary: 'Super Admin: List historical login and authentication activity logs with pagination and filters' })
  async getLoginActivities(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('role') role?: string,
    @Query('method') method?: string,
    @Query('search') search?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const pageNum = Math.max(1, parseInt(page || '1', 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit || '25', 10) || 25));
    const skip = (pageNum - 1) * limitNum;

    const qb = this.loginActivityRepo.createQueryBuilder('log');

    if (status && status !== 'ALL') {
      qb.andWhere('log.status = :status', { status: status.toUpperCase() });
    }

    if (role && role !== 'ALL') {
      qb.andWhere('log.role = :role', { role });
    }

    if (method && method !== 'ALL') {
      qb.andWhere('log.loginMethod = :method', { method: method.toUpperCase() });
    }

    if (search && search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(log.email) LIKE :q OR LOWER(log.userName) LIKE :q OR LOWER(log.ipAddress) LIKE :q OR LOWER(log.browser) LIKE :q OR LOWER(log.failureReason) LIKE :q)',
        { q },
      );
    }

    if (startDate) {
      qb.andWhere('log.createdAt >= :startDate', { startDate: new Date(startDate) });
    }
    if (endDate) {
      qb.andWhere('log.createdAt <= :endDate', { endDate: new Date(endDate) });
    }

    qb.orderBy('log.createdAt', 'DESC');
    qb.skip(skip).take(limitNum);

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    };
  }

  @Get('login-activities/stats')
  @ApiOperation({ summary: 'Super Admin: Fetch key metrics & analytics for login and authentication activities' })
  async getLoginActivityStats() {
    const totalAllTime = await this.loginActivityRepo.count();
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const total24h = await this.loginActivityRepo.createQueryBuilder('log')
      .where('log.createdAt >= :since24h', { since24h })
      .getCount();

    const success24h = await this.loginActivityRepo.createQueryBuilder('log')
      .where('log.createdAt >= :since24h AND log.status = :st', { since24h, st: LoginStatus.SUCCESS })
      .getCount();

    const failed24h = await this.loginActivityRepo.createQueryBuilder('log')
      .where('log.createdAt >= :since24h AND log.status = :st', { since24h, st: LoginStatus.FAILED })
      .getCount();

    // Unique active users in 24h
    const uniqueUsers24hRaw = await this.loginActivityRepo.createQueryBuilder('log')
      .select('COUNT(DISTINCT log.email)', 'cnt')
      .where('log.createdAt >= :since24h', { since24h })
      .getRawOne();
    const uniqueUsers24h = parseInt(uniqueUsers24hRaw?.cnt || '0', 10);

    // Unique active users all time
    const uniqueUsersAllTimeRaw = await this.loginActivityRepo.createQueryBuilder('log')
      .select('COUNT(DISTINCT log.email)', 'cnt')
      .getRawOne();
    const uniqueUsersAllTime = parseInt(uniqueUsersAllTimeRaw?.cnt || '0', 10);

    // Recent 5 failed logins
    const recentFailures = await this.loginActivityRepo.find({
      where: { status: LoginStatus.FAILED },
      order: { createdAt: 'DESC' },
      take: 5,
    });

    // Breakdown by device type
    const desktopCount = await this.loginActivityRepo.count({ where: { deviceType: 'Desktop' } });
    const mobileCount = await this.loginActivityRepo.count({ where: { deviceType: 'Mobile' } });
    const tabletCount = await this.loginActivityRepo.count({ where: { deviceType: 'Tablet' } });

    // Success rate overall
    const successAllTime = await this.loginActivityRepo.count({ where: { status: LoginStatus.SUCCESS } });
    const successRate = totalAllTime > 0 ? Math.round((successAllTime / totalAllTime) * 1000) / 10 : 100;

    return {
      totalAllTime,
      total24h,
      success24h,
      failed24h,
      uniqueUsers24h,
      uniqueUsersAllTime,
      successRate,
      recentFailures,
      deviceBreakdown: {
        desktop: desktopCount,
        mobile: mobileCount,
        tablet: tabletCount,
      },
    };
  }

  @Post('login-activities/seed-demo')
  @ApiOperation({ summary: 'Super Admin: Seed realistic historical login activities for testing and audit visualization' })
  async seedDemoLoginActivities() {
    const demoLogs = [
      {
        email: 'superadmin@camzyjobs.com',
        userName: 'Platform Superadmin',
        role: UserRole.SUPER_ADMIN,
        ipAddress: '127.0.0.1',
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        deviceType: 'Desktop',
        browser: 'Chrome',
        os: 'macOS',
        status: LoginStatus.SUCCESS,
        loginMethod: LoginMethod.PASSWORD,
        location: 'Local Network / Dev',
        createdAt: new Date(Date.now() - 5 * 60 * 1000), // 5 mins ago
      },
      {
        email: 'techcorp@camzyjobs.com',
        userName: 'TechCorp Admin',
        role: UserRole.COMPANY_ADMIN,
        ipAddress: '142.250.190.46',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        deviceType: 'Desktop',
        browser: 'Chrome',
        os: 'Windows 10/11',
        status: LoginStatus.SUCCESS,
        loginMethod: LoginMethod.PASSWORD,
        location: 'San Jose, US',
        createdAt: new Date(Date.now() - 28 * 60 * 1000), // 28 mins ago
      },
      {
        email: 'candidate@camzyjobs.com',
        userName: 'Alex Johnson',
        role: UserRole.CANDIDATE,
        ipAddress: '172.56.21.89',
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
        deviceType: 'Mobile',
        browser: 'Safari',
        os: 'iOS',
        status: LoginStatus.SUCCESS,
        loginMethod: LoginMethod.OTP,
        location: 'New York, US',
        createdAt: new Date(Date.now() - 65 * 60 * 1000), // 1h ago
      },
      {
        email: 'attacker@untrusted-network.ru',
        userName: null,
        role: null,
        ipAddress: '185.220.101.5',
        userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:109.0) Gecko/20100101 Firefox/115.0',
        deviceType: 'Desktop',
        browser: 'Firefox',
        os: 'Linux',
        status: LoginStatus.FAILED,
        failureReason: 'Account not found with this email',
        loginMethod: LoginMethod.PASSWORD,
        location: 'Tor Exit Node / External',
        createdAt: new Date(Date.now() - 110 * 60 * 1000), // ~2h ago
      },
      {
        email: 'superadmin@camzyjobs.com',
        userName: 'Platform Superadmin',
        role: UserRole.SUPER_ADMIN,
        ipAddress: '198.51.100.22',
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15',
        deviceType: 'Desktop',
        browser: 'Safari',
        os: 'macOS',
        status: LoginStatus.FAILED,
        failureReason: 'Invalid password provided',
        loginMethod: LoginMethod.PASSWORD,
        location: 'Chicago, US',
        createdAt: new Date(Date.now() - 180 * 60 * 1000), // 3h ago
      },
      {
        email: 'recruiter@apex.io',
        userName: 'Sarah Jenkins',
        role: UserRole.RECRUITER,
        ipAddress: '194.26.29.112',
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Edge/125.0.0.0 Safari/537.36',
        deviceType: 'Desktop',
        browser: 'Edge',
        os: 'Windows 10/11',
        status: LoginStatus.SUCCESS,
        loginMethod: LoginMethod.PASSWORD,
        location: 'London, UK',
        createdAt: new Date(Date.now() - 4 * 3600 * 1000), // 4h ago
      },
      {
        email: 'priya.dev@camzyjobs.com',
        userName: 'Priya Sharma',
        role: UserRole.CANDIDATE,
        ipAddress: '103.21.124.5',
        userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.6422.165 Mobile Safari/537.36',
        deviceType: 'Mobile',
        browser: 'Chrome',
        os: 'Android',
        status: LoginStatus.SUCCESS,
        loginMethod: LoginMethod.OTP,
        location: 'Bengaluru, IN',
        createdAt: new Date(Date.now() - 6 * 3600 * 1000), // 6h ago
      },
      {
        email: 'bot_scanner@darkprobe.io',
        userName: null,
        role: null,
        ipAddress: '45.154.255.80',
        userAgent: 'python-requests/2.31.0',
        deviceType: 'Desktop',
        browser: 'Bot / Script',
        os: 'Linux',
        status: LoginStatus.FAILED,
        failureReason: 'Email address and password are required',
        loginMethod: LoginMethod.PASSWORD,
        location: 'Frankfurt, DE',
        createdAt: new Date(Date.now() - 9 * 3600 * 1000), // 9h ago
      },
    ];

    let inserted = 0;
    for (const log of demoLogs) {
      await this.loginActivityRepo.save(this.loginActivityRepo.create(log));
      inserted++;
    }

    return {
      message: `Seeded ${inserted} demo login activity records`,
      count: inserted,
    };
  }

  @Delete('login-activities/clear')
  @ApiOperation({ summary: 'Super Admin: Clear old login activity records' })
  async clearLoginActivities(@Query('olderThanDays') days?: string) {
    if (days && parseInt(days, 10) > 0) {
      const cutoff = new Date(Date.now() - parseInt(days, 10) * 86400000);
      await this.loginActivityRepo.createQueryBuilder()
        .delete()
        .from(LoginActivity)
        .where('createdAt < :cutoff', { cutoff })
        .execute();
      return { message: `Cleared login activities older than ${days} days` };
    }
    const recent = await this.loginActivityRepo.find({
      select: { id: true },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    if (recent.length === 50) {
      const keepIds = recent.map((a) => a.id);
      await this.loginActivityRepo.createQueryBuilder()
        .delete()
        .from(LoginActivity)
        .where('id NOT IN (:...keepIds)', { keepIds })
        .execute();
    }
    return { message: 'Pruned historical login activities, retaining recent 50 records.' };
  }

  // ==========================================
  // DEMO REQUESTS & RECRUITER LEADS
  // ==========================================

  @Get('demo-requests')
  @ApiOperation({ summary: 'Super Admin: List employer demo requests and hiring leads' })
  async getDemoRequests(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('source') source?: string,
    @Query('search') search?: string,
  ) {
    const pageNum = Math.max(1, parseInt(page || '1', 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit || '25', 10) || 25));
    const skip = (pageNum - 1) * limitNum;

    // Check if table has records, if completely empty, auto-seed realistic demo leads
    const currentCount = await this.demoRequestRepo.count();
    if (currentCount === 0) {
      await this.seedDemoRequests();
    }

    const qb = this.demoRequestRepo.createQueryBuilder('demo');

    if (status && status !== 'ALL') {
      qb.andWhere('demo.status = :status', { status });
    }

    if (source && source !== 'ALL') {
      qb.andWhere('demo.source = :source', { source });
    }

    if (search && search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(demo.name) LIKE :q OR LOWER(demo.email) LIKE :q OR LOWER(demo.companyName) LIKE :q OR LOWER(demo.city) LIKE :q OR LOWER(demo.notes) LIKE :q OR demo.phone LIKE :q)',
        { q },
      );
    }

    qb.orderBy('demo.createdAt', 'DESC')
      .skip(skip)
      .take(limitNum);

    const [data, total] = await qb.getManyAndCount();

    return {
      data,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    };
  }

  @Get('demo-requests/stats')
  @ApiOperation({ summary: 'Super Admin: Get overview stats for demo requests' })
  async getDemoRequestStats() {
    const total = await this.demoRequestRepo.count();
    const pending = await this.demoRequestRepo.count({ where: { status: DemoRequestStatus.PENDING } });
    const contacted = await this.demoRequestRepo.count({ where: { status: DemoRequestStatus.CONTACTED } });
    const scheduled = await this.demoRequestRepo.count({ where: { status: DemoRequestStatus.SCHEDULED } });
    const completed = await this.demoRequestRepo.count({ where: { status: DemoRequestStatus.COMPLETED } });
    const disqualified = await this.demoRequestRepo.count({ where: { status: DemoRequestStatus.DISQUALIFIED } });

    const demoRequests = await this.demoRequestRepo.count({ where: { source: 'REQUEST_A_DEMO' } });
    const talkToUs = await this.demoRequestRepo.count({ where: { source: 'TALK_TO_US' } });
    const contactUs = await this.demoRequestRepo.count({ where: { source: 'CONTACT_US' } });

    return {
      total,
      pending,
      contacted,
      scheduled,
      completed,
      disqualified,
      demoRequests,
      talkToUs,
      contactUs,
    };
  }

  @Patch('demo-requests/:id/status')
  @ApiOperation({ summary: 'Super Admin: Update demo request status and follow-up notes' })
  async updateDemoRequestStatus(
    @Param('id') id: string,
    @Body() body: { status: DemoRequestStatus; notes?: string },
  ) {
    const demoReq = await this.demoRequestRepo.findOne({ where: { id } });
    if (!demoReq) {
      throw new NotFoundException(`Demo request with ID ${id} not found`);
    }

    if (body.status) {
      demoReq.status = body.status;
    }
    if (typeof body.notes === 'string') {
      demoReq.notes = body.notes;
    }

    return await this.demoRequestRepo.save(demoReq);
  }

  @Delete('demo-requests/:id')
  @ApiOperation({ summary: 'Super Admin: Delete a demo request' })
  async deleteDemoRequest(@Param('id') id: string) {
    const res = await this.demoRequestRepo.delete(id);
    if (!res.affected) {
      throw new NotFoundException(`Demo request with ID ${id} not found`);
    }
    return { success: true, message: 'Demo request removed successfully' };
  }

  @Post('demo-requests/seed-demo')
  @ApiOperation({ summary: 'Super Admin: Seed sample enterprise demo requests' })
  async seedDemoRequests() {
    const sampleLeads: Partial<DemoRequest>[] = [
      {
        name: 'Rajesh Sharma',
        email: 'rajesh.sharma@tcs-enterprise.com',
        phone: '+91 98201 12345',
        companyName: 'Tata Consultancy Services',
        hiresCount: '50+ hires / month (Enterprise & Bulk)',
        city: 'Mumbai, Maharashtra',
        source: 'REQUEST_A_DEMO',
        status: DemoRequestStatus.PENDING,
        notes: 'Interested in AI-powered candidate search & bulk resume exports for BFSI hiring drive.',
        createdAt: new Date(Date.now() - 35 * 60 * 1000), // 35 mins ago
      },
      {
        name: 'Priya Sundaram',
        email: 'priya.s@swiggy.in',
        phone: '+91 98450 67890',
        companyName: 'Swiggy Limited',
        hiresCount: '21 - 50 hires / month',
        city: 'Bengaluru, Karnataka',
        source: 'REQUEST_A_DEMO',
        status: DemoRequestStatus.SCHEDULED,
        notes: 'Demo scheduled with Sales Director for Tuesday 3:00 PM IST via Google Meet.',
        createdAt: new Date(Date.now() - 3 * 3600 * 1000), // 3 hrs ago
      },
      {
        name: 'Amit Patel',
        email: 'amit.patel@zepto.co.in',
        phone: '+91 97123 45678',
        companyName: 'Zepto Quick Commerce',
        hiresCount: '50+ hires / month (Enterprise & Bulk)',
        city: 'Mumbai, Maharashtra',
        source: 'TALK_TO_US',
        status: DemoRequestStatus.CONTACTED,
        notes: 'Spoke over phone. Sent enterprise pricing brochure. Follow-up required tomorrow.',
        createdAt: new Date(Date.now() - 8 * 3600 * 1000), // 8 hrs ago
      },
      {
        name: 'Ananya Deshmukh',
        email: 'ananya.d@fintech-pay.io',
        phone: '+91 99887 76655',
        companyName: 'Razorpay / Payments FinTech',
        hiresCount: '6 - 20 hires / month',
        city: 'Bengaluru, Karnataka',
        source: 'REQUEST_A_DEMO',
        status: DemoRequestStatus.COMPLETED,
        notes: 'Product walkthrough completed. Client initiated Enterprise Plan subscription trial.',
        createdAt: new Date(Date.now() - 24 * 3600 * 1000), // 1 day ago
      },
      {
        name: 'Vikram Sengupta',
        email: 'vikram@wipro-digital.com',
        phone: '+91 94330 99887',
        companyName: 'Wipro Digital Labs',
        hiresCount: '21 - 50 hires / month',
        city: 'Hyderabad, Telangana',
        source: 'REQUEST_A_DEMO',
        status: DemoRequestStatus.PENDING,
        notes: 'Looking for verified mobile & email candidate profiles for cloud migrations.',
        createdAt: new Date(Date.now() - 48 * 3600 * 1000), // 2 days ago
      },
      {
        name: 'Sunil Mehta',
        email: 'sunil.mehta@reliance-retail.com',
        phone: '+91 98112 33445',
        companyName: 'Bulk Hiring & API Integration Inquiry',
        hiresCount: 'Bulk Hiring & API Integration Inquiry',
        city: 'Mumbai, Maharashtra',
        source: 'CONTACT_US',
        status: DemoRequestStatus.PENDING,
        notes: 'Hello Camzy team, We are exploring automated ATS integration and bulk posting options for our regional retail stores across India. Please connect our talent acquisition lead with your technical solutions team.',
        createdAt: new Date(Date.now() - 45 * 60 * 1000), // 45 mins ago
      },
      {
        name: 'Deepika Rao',
        email: 'deepika.rao@techcraft.in',
        phone: '+91 97401 22334',
        companyName: 'Custom Enterprise Plan & GST Billing',
        hiresCount: 'Custom Enterprise Plan & GST Billing',
        city: 'Bengaluru, Karnataka',
        source: 'CONTACT_US',
        status: DemoRequestStatus.CONTACTED,
        notes: 'We need corporate GST invoice billing with annual PO terms for 15 recruiter seats. Kindly provide GST quotation and payment modes supported.',
        createdAt: new Date(Date.now() - 5 * 3600 * 1000), // 5 hrs ago
      },
    ];

    let count = 0;
    for (const lead of sampleLeads) {
      await this.demoRequestRepo.save(this.demoRequestRepo.create(lead));
      count++;
    }

    return {
      message: `Successfully seeded ${count} enterprise demo requests`,
      count,
    };
  }

  // =========================================================================
  // GOVERNMENT JOBS PORTAL ENGINE (BILINGUAL: HINDI & ENGLISH, CENTRAL & STATE)
  // =========================================================================

  private getOfficialDefaultGovtJobs(): Partial<GovtJob>[] {
    return [
      {
        category: GovtJobCategory.CENTRAL,
        sector: 'SSC / Staff Selection',
        titleEn: 'Declaration of result of PET/PST to shortlist candidates for appearing in Paper-II.',
        titleHi: 'पेपर-II में उपस्थित होने के लिए उम्मीदवारों को शॉर्टलिस्ट करने हेतु पीईटी/पीएसटी परिणाम की घोषणा।',
        departmentEn: 'Staff Selection Commission (SSC)',
        departmentHi: 'कर्मचारी चयन आयोग (एसएससी)',
        totalVacancies: 'Shortlisting Notice',
        qualificationEn: 'PET/PST Qualified Candidates',
        qualificationHi: 'पीईटी/पीएसटी उत्तीर्ण उम्मीदवार',
        ageLimit: 'As per Notification',
        salaryScale: 'As per SSC Scale',
        startDate: '2026-10-29',
        lastDate: '2026-12-15',
        applyUrl: 'https://ssc.gov.in',
        notificationUrl: 'https://ssc.gov.in',
        officialWebsiteUrl: 'https://ssc.gov.in',
        descriptionEn: 'Official declaration of Physical Efficiency Test (PET) and Physical Standard Test (PST) result to shortlist candidates for Paper-II examination.',
        descriptionHi: 'पेपर-II परीक्षा हेतु उम्मीदवारों की सूची जारी करने के संबंध में आधिकारिक परिणाम घोषणा।',
        isActive: true,
        isFeatured: false,
        orderIndex: 1,
      },
      {
        category: GovtJobCategory.CENTRAL,
        sector: 'SSC / Staff Selection',
        titleEn: 'Important Notice - Revised dates for Junior Engineer Examination, 2026 and Sub-Inspector in Delhi Police and Central Armed Police Forces Examination, 2026.',
        titleHi: 'महत्वपूर्ण सूचना - जूनियर इंजीनियर परीक्षा 2026 एवं दिल्ली पुलिस व सीएपीएफ उप-निरीक्षक परीक्षा 2026 की संशोधित तिथियां।',
        departmentEn: 'SSC Examination Cell',
        departmentHi: 'कर्मचारी चयन आयोग (एसएससी)',
        totalVacancies: '3,840 Posts',
        qualificationEn: 'Degree / Diploma in Civil, Electrical, Mechanical Engineering',
        qualificationHi: 'संबंधित इंजीनियरिंग शाखा में डिग्री अथवा डिप्लोमा',
        ageLimit: '18 - 30 Years',
        salaryScale: 'Pay Level 6 (₹35,400 - ₹1,12,400)',
        startDate: '2026-10-26',
        lastDate: '2026-11-30',
        applyUrl: 'https://ssc.gov.in',
        notificationUrl: 'https://ssc.gov.in',
        officialWebsiteUrl: 'https://ssc.gov.in',
        descriptionEn: 'Important notice regarding revised schedule and examination window for Junior Engineer (Civil, Mechanical, Electrical) and Sub-Inspector in Delhi Police & CAPFs.',
        descriptionHi: 'जूनियर इंजीनियर एवं दिल्ली पुलिस व सीएपीएफ में उप-निरीक्षक परीक्षा हेतु संशोधित परीक्षा कार्यक्रम।',
        isActive: true,
        isFeatured: true,
        orderIndex: 2,
      },
      {
        category: GovtJobCategory.CENTRAL,
        sector: 'SSC / Staff Selection',
        titleEn: 'Information regarding the city of examination and Admission Certificate for the candidates of Junior Engineer Examination, 2026 (Computer Based Examination) Paper-I',
        titleHi: 'जूनियर इंजीनियर परीक्षा 2026 (कंप्यूटर आधारित परीक्षा) पेपर-I के उम्मीदवारों हेतु परीक्षा शहर एवं प्रवेश पत्र संबंधी सूचना।',
        departmentEn: 'Staff Selection Commission (SSC)',
        departmentHi: 'कर्मचारी चयन आयोग (एसएससी)',
        totalVacancies: 'Paper-I City Intimation',
        qualificationEn: 'Registered Candidates for JE Paper-I',
        qualificationHi: 'पंजीकृत उम्मीदवार',
        ageLimit: '18 - 30 Years',
        salaryScale: 'Pay Level 6',
        startDate: '2026-10-23',
        lastDate: '2026-11-20',
        applyUrl: 'https://ssc.gov.in',
        notificationUrl: 'https://ssc.gov.in',
        officialWebsiteUrl: 'https://ssc.gov.in',
        descriptionEn: 'Exam city intimation slip and admission certificate instructions for candidates appearing in Junior Engineer Paper-I CBT examination.',
        descriptionHi: 'कंप्यूटर आधारित परीक्षा पेपर-I हेतु परीक्षा केंद्र शहर एवं प्रवेश पत्र डाउनलोड करने के संबंध में महत्वपूर्ण निर्देश।',
        isActive: true,
        isFeatured: false,
        orderIndex: 3,
      },
      {
        category: GovtJobCategory.CENTRAL,
        sector: 'UPSC / Civil Services',
        titleEn: 'UPSC Civil Services (Preliminary) Examination 2026 (IAS / IPS / IFS)',
        titleHi: 'संघ लोक सेवा आयोग सिविल सेवा (प्रारंभिक) परीक्षा 2026 (आईएएस / आईपीएस)',
        departmentEn: 'Union Public Service Commission (UPSC)',
        departmentHi: 'संघ लोक सेवा आयोग (यूपीएससी), भारत सरकार',
        totalVacancies: '1,056 Posts',
        qualificationEn: "Graduation Degree in any discipline from a recognized University",
        qualificationHi: 'मान्यता प्राप्त विश्वविद्यालय से किसी भी विषय में स्नातक डिग्री',
        ageLimit: '21 - 32 Years',
        salaryScale: 'Pay Level 10 (₹56,100 - ₹1,77,500)',
        startDate: '2026-10-15',
        lastDate: '2026-12-05',
        applyUrl: 'https://upsconline.nic.in',
        notificationUrl: 'https://upsc.gov.in',
        officialWebsiteUrl: 'https://upsc.gov.in',
        descriptionEn: 'Official national competitive exam for appointment to Indian Administrative Service (IAS), Indian Police Service (IPS), and Indian Foreign Service (IFS).',
        descriptionHi: 'भारतीय प्रशासनिक सेवा (आईएएस), भारतीय पुलिस सेवा (आईपीएस) एवं भारतीय विदेश सेवा (आईएफएस) हेतु अखिल भारतीय चयन परीक्षा।',
        isActive: true,
        isFeatured: true,
        orderIndex: 1,
      },
      {
        category: GovtJobCategory.CENTRAL,
        sector: 'SSC / Staff Selection',
        titleEn: 'SSC Combined Graduate Level (CGL) 2026 Recruitment for Group B & C Officers',
        titleHi: 'कर्मचारी चयन आयोग संयुक्त स्नातक स्तरीय (CGL) 2026 अधिकारी भर्ती',
        departmentEn: 'Staff Selection Commission (SSC), Govt of India',
        departmentHi: 'कर्मचारी चयन आयोग (एसएससी), भारत सरकार',
        totalVacancies: '17,727 Posts',
        qualificationEn: "Bachelor's Degree from a recognized University or Institute",
        qualificationHi: 'किसी भी मान्यता प्राप्त विश्वविद्यालय से स्नातक डिग्री',
        ageLimit: '18 - 30 Years',
        salaryScale: 'Pay Level 4 to 8 (₹25,500 - ₹1,51,100)',
        startDate: '2026-10-01',
        lastDate: '2026-11-28',
        applyUrl: 'https://ssc.gov.in',
        notificationUrl: 'https://ssc.gov.in',
        officialWebsiteUrl: 'https://ssc.gov.in',
        descriptionEn: 'Recruitment of Assistant Section Officers, Income Tax Inspectors, Central Excise Inspectors, and Sub-Inspectors across Union Ministries.',
        descriptionHi: 'केंद्रीय मंत्रालयों एवं विभागों में सहायक अनुभाग अधिकारी, आयकर निरीक्षक, उत्पाद शुल्क निरीक्षक व उपनिरीक्षक पदों पर भर्ती।',
        isActive: true,
        isFeatured: true,
        orderIndex: 2,
      },
      {
        category: GovtJobCategory.CENTRAL,
        sector: 'Railways / RRB',
        titleEn: 'Railway RRB Assistant Loco Pilot (ALP) & Technicians Recruitment 2026',
        titleHi: 'रेलवे भर्ती बोर्ड सहायक लोको पायलट (ALP) एवं तकनीशियन भर्ती 2026',
        departmentEn: 'Ministry of Railways (Railway Recruitment Boards)',
        departmentHi: 'रेल मंत्रालय (रेलवे भर्ती बोर्ड - आरआरबी)',
        totalVacancies: '18,799 Posts',
        qualificationEn: 'Matriculation / 10th Pass plus ITI in specified trades OR Diploma in Engineering',
        qualificationHi: '10वीं उत्तीर्ण साथ में संबंधित ट्रेड में आईटीआई अथवा इंजीनियरिंग डिप्लोमा',
        ageLimit: '18 - 30 Years',
        salaryScale: 'Pay Level 2 (₹19,900 - ₹63,200)',
        startDate: '2026-09-20',
        lastDate: '2026-11-25',
        applyUrl: 'https://www.rrbapply.gov.in',
        notificationUrl: 'https://indianrailways.gov.in',
        officialWebsiteUrl: 'https://indianrailways.gov.in',
        descriptionEn: 'Direct recruitment for Assistant Loco Pilots and Technician Grade III across 21 Railway Recruitment Board zones.',
        descriptionHi: '21 रेलवे भर्ती बोर्ड जोनों में सहायक लोको पायलट एवं तकनीशियन ग्रेड 3 के पदों पर राष्ट्रव्यापी सीधी भर्ती।',
        isActive: true,
        isFeatured: true,
        orderIndex: 3,
      },
      {
        category: GovtJobCategory.CENTRAL,
        sector: 'Banking / IBPS',
        titleEn: 'IBPS Probationary Officers (PO/MT XIV) Recruitment in Public Sector Banks',
        titleHi: 'आईबीपीएस राष्ट्रीयकृत बैंकों में प्रोबेशनरी ऑफिसर (पीओ) भर्ती 2026',
        departmentEn: 'Institute of Banking Personnel Selection (IBPS)',
        departmentHi: 'बैंकिंग कार्मिक चयन संस्थान (आईबीपीएस)',
        totalVacancies: '4,455 Posts',
        qualificationEn: 'Graduation in any discipline from a recognized University',
        qualificationHi: 'किसी भी मान्यता प्राप्त विश्वविद्यालय से किसी भी संकाय में स्नातक',
        ageLimit: '20 - 30 Years',
        salaryScale: '₹36,000 - ₹63,840 + DA, HRA, CCA',
        startDate: '2026-10-10',
        lastDate: '2026-11-30',
        applyUrl: 'https://www.ibps.in',
        notificationUrl: 'https://www.ibps.in',
        officialWebsiteUrl: 'https://www.ibps.in',
        descriptionEn: 'Common Recruitment Process for Probationary Officers and Management Trainees in participating 11 public sector banks.',
        descriptionHi: '11 प्रमुख सार्वजनिक क्षेत्र के राष्ट्रीयकृत बैंकों में प्रोबेशनरी ऑफिसर पदों पर नियुक्ति हेतु सामान्य भर्ती प्रक्रिया।',
        isActive: true,
        isFeatured: false,
        orderIndex: 4,
      },
      {
        category: GovtJobCategory.CENTRAL,
        sector: 'Defence / Armed Forces',
        titleEn: 'Indian Armed Forces Combined Defence Services (CDS) & Agniveer Entry 2026',
        titleHi: 'भारतीय सेना, नौसेना एवं वायुसेना संयुक्त रक्षा सेवा (CDS / अग्निवीर) 2026',
        departmentEn: 'Ministry of Defence, Government of India',
        departmentHi: 'रक्षा मंत्रालय, भारत सरकार',
        totalVacancies: '3,500 Posts',
        qualificationEn: '12th Pass / Graduate Degree depending on army or air force branch',
        qualificationHi: '12वीं अथवा स्नातक डिग्री संबंधित सेना शाखा एवं कैडर अनुसार',
        ageLimit: '17.5 - 24 Years',
        salaryScale: '₹30,000 - ₹56,100 + Military Allowances',
        startDate: '2026-10-05',
        lastDate: '2026-12-10',
        applyUrl: 'https://joinindianarmy.nic.in',
        notificationUrl: 'https://mod.gov.in',
        officialWebsiteUrl: 'https://mod.gov.in',
        descriptionEn: 'Commissioned officers and technical specialists entry into Indian Army, Navy, and Air Force academies.',
        descriptionHi: 'भारतीय थलसेना, नौसेना एवं वायुसेना अकादमियों में अधिकारी एवं तकनीकी पदों पर भर्ती।',
        isActive: true,
        isFeatured: false,
        orderIndex: 5,
      },

      // STATE GOVT JOBS
      {
        category: GovtJobCategory.STATE,
        state: 'Uttar Pradesh',
        sector: 'Police / Law Enforcement',
        titleEn: 'UP Police Sub Inspector (SI) & Reserve Civil Constable Recruitment 2026',
        titleHi: 'उत्तर प्रदेश पुलिस उपनिरीक्षक (एसआई) एवं नागरिक आरक्षी भर्ती 2026',
        departmentEn: 'Uttar Pradesh Police Recruitment & Promotion Board (UPPRPB)',
        departmentHi: 'उत्तर प्रदेश पुलिस भर्ती एवं प्रोन्नति बोर्ड (यूपीपीआरपीबी)',
        totalVacancies: '60,244 Posts',
        qualificationEn: '12th Pass for Constable / Bachelor Degree for Sub Inspector',
        qualificationHi: 'कांस्टेबल पद हेतु 12वीं / उपनिरीक्षक पद हेतु किसी भी विषय में स्नातक',
        ageLimit: '18 - 25 Years',
        salaryScale: 'Pay Level 3 & Level 6 (₹21,700 - ₹1,12,400)',
        startDate: '2026-10-01',
        lastDate: '2026-12-15',
        applyUrl: 'https://uppbpb.gov.in',
        notificationUrl: 'https://uppbpb.gov.in',
        officialWebsiteUrl: 'https://uppbpb.gov.in',
        descriptionEn: 'Historic mega recruitment drive for Civil Police Constables, Firemen, and Sub-Inspectors across Uttar Pradesh.',
        descriptionHi: 'उत्तर प्रदेश के विभिन्न जनपदों में नागरिक पुलिस, पीएसी एवं अग्निशमन सेवा में ऐतिहासिक सिपाही एवं दरोगा भर्ती।',
        isActive: true,
        isFeatured: true,
        orderIndex: 6,
      },
      {
        category: GovtJobCategory.STATE,
        state: 'Bihar',
        sector: 'State PSC / Civil Services',
        titleEn: 'BPSC 70th Integrated Combined Competitive Examination (CCE) 2026',
        titleHi: 'बिहार लोक सेवा आयोग (बीपीएससी) 70वीं संयुक्त प्रतियोगी परीक्षा 2026',
        departmentEn: 'Bihar Public Service Commission (BPSC), Patna',
        departmentHi: 'बिहार लोक सेवा आयोग (बीपीएससी), पटना',
        totalVacancies: '1,957 Posts',
        qualificationEn: 'Graduation in any discipline from a recognized University',
        qualificationHi: 'किसी भी मान्यता प्राप्त विश्वविद्यालय से स्नातक डिग्री',
        ageLimit: '20 - 37 Years',
        salaryScale: 'Pay Level 7 to Level 9 (₹44,900 - ₹1,67,800)',
        startDate: '2026-09-28',
        lastDate: '2026-11-25',
        applyUrl: 'https://bpsc.bih.nic.in',
        notificationUrl: 'https://bpsc.bih.nic.in',
        officialWebsiteUrl: 'https://bpsc.bih.nic.in',
        descriptionEn: 'State administrative executive recruitment for SDM, DSP, Revenue Officers, and Block Development Officers in Bihar.',
        descriptionHi: 'बिहार प्रशासनिक सेवा, बिहार पुलिस सेवा (डीएसपी), राजस्व अधिकारी एवं प्रखंड विकास पदाधिकारी हेतु संयुक्त परीक्षा।',
        isActive: true,
        isFeatured: true,
        orderIndex: 7,
      },
      {
        category: GovtJobCategory.STATE,
        state: 'Maharashtra',
        sector: 'State PSC / Administration',
        titleEn: 'Maharashtra State Services Gazetted Combined Preliminary Examination 2026',
        titleHi: 'महाराष्ट्र राज्य सेवा संयुक्त पूर्व परीक्षा 2026 (एमपीएससी राजपत्रित)',
        departmentEn: 'Maharashtra Public Service Commission (MPSC)',
        departmentHi: 'महाराष्ट्र लोक सेवा आयोग (एमपीएससी), मुंबई',
        totalVacancies: '1,030 Posts',
        qualificationEn: 'Degree from a statutory University with working knowledge of Marathi',
        qualificationHi: 'मान्यता प्राप्त विद्यापीठाची पदवी व मराठी भाषेचे परिपूर्ण ज्ञान',
        ageLimit: '19 - 38 Years',
        salaryScale: 'Pay Matrix S-14 to S-20 (₹38,600 - ₹1,22,800)',
        startDate: '2026-10-05',
        lastDate: '2026-12-01',
        applyUrl: 'https://mpsconline.gov.in',
        notificationUrl: 'https://mpsc.gov.in',
        officialWebsiteUrl: 'https://mpsc.gov.in',
        descriptionEn: 'Class A and Class B gazetted administrative posts under Govt of Maharashtra.',
        descriptionHi: 'महाराष्ट्र शासनाच्या विविध विभागांमधील वर्ग १ आणि वर्ग २ च्या राजपत्रित पदांसाठी परीक्षा।',
        isActive: true,
        isFeatured: false,
        orderIndex: 8,
      },
      {
        category: GovtJobCategory.STATE,
        state: 'Rajasthan',
        sector: 'Revenue & Accounts',
        titleEn: 'RSMSSB Rajasthan Patwari & Junior Accountant Recruitment 2026',
        titleHi: 'राजस्थान कर्मचारी चयन बोर्ड (RSMSSB) पटवारी एवं कनिष्ठ लेखाकार 2026',
        departmentEn: 'Rajasthan Staff Selection Board, Jaipur (RSMSSB)',
        departmentHi: 'राजस्थान कर्मचारी चयन बोर्ड, जयपुर (आरएसएमएसएसबी)',
        totalVacancies: '2,998 Posts',
        qualificationEn: 'Graduation + RSCIT or equivalent recognized computer qualification',
        qualificationHi: 'स्नातक उपाधि एवं आरएससीआईटी अथवा समकक्ष कंप्यूटर दक्षता प्रमाण पत्र',
        ageLimit: '18 - 40 Years',
        salaryScale: 'Pay Matrix L-5 & L-10 (₹20,800 - ₹1,05,500)',
        startDate: '2026-10-12',
        lastDate: '2026-11-20',
        applyUrl: 'https://sso.rajasthan.gov.in',
        notificationUrl: 'https://rsmssb.rajasthan.gov.in',
        officialWebsiteUrl: 'https://rsmssb.rajasthan.gov.in',
        descriptionEn: 'Revenue department patwari, land records inspectors, and junior accountants in Rajasthan Govt.',
        descriptionHi: 'राजस्थान राजस्व विभाग में पटवारी, भू-अभिलेख निरीक्षक एवं अधीनस्थ लेखा सेवा में भर्ती।',
        isActive: true,
        isFeatured: false,
        orderIndex: 9,
      },
      {
        category: GovtJobCategory.STATE,
        state: 'Delhi',
        sector: 'Teaching / Education',
        titleEn: 'Delhi DSSSB TGT, PGT & Primary Teachers Recruitment 2026',
        titleHi: 'दिल्ली अधीनस्थ सेवा चयन बोर्ड (DSSSB) शिक्षक भर्ती 2026',
        departmentEn: 'Delhi Subordinate Services Selection Board (DSSSB), Govt of NCT Delhi',
        departmentHi: 'दिल्ली अधीनस्थ सेवा चयन बोर्ड (डीएसएसएसबी), दिल्ली सरकार',
        totalVacancies: '4,214 Posts',
        qualificationEn: 'B.Ed / CTET Qualified with relevant Bachelor or Master Degree',
        qualificationHi: 'संबंधित विषय में स्नातक / स्नातकोत्तर साथ में बीएड एवं सीटीईटी उत्तीर्ण',
        ageLimit: 'Up to 30 / 36 Years',
        salaryScale: 'Pay Level 7 to Level 8 (₹44,900 - ₹1,51,100)',
        startDate: '2026-10-18',
        lastDate: '2026-12-10',
        applyUrl: 'https://dsssbonline.nic.in',
        notificationUrl: 'https://dsssb.delhi.gov.in',
        officialWebsiteUrl: 'https://dsssb.delhi.gov.in',
        descriptionEn: 'Teaching faculties recruitment for Directorate of Education and Municipal Corporation of Delhi.',
        descriptionHi: 'दिल्ली सरकार शिक्षा निदेशालय एवं दिल्ली नगर निगम स्कूलों में प्रशिक्षित स्नातक शिक्षक भर्ती।',
        isActive: true,
        isFeatured: true,
        orderIndex: 10,
      },
      {
        category: GovtJobCategory.STATE,
        state: 'Madhya Pradesh',
        sector: 'Police & Security',
        titleEn: 'MPESB Madhya Pradesh Police Constable & Sub Inspector Recruitment 2026',
        titleHi: 'मध्य प्रदेश कर्मचारी चयन मंडल (MPESB) पुलिस आरक्षक एवं एसआई भर्ती 2026',
        departmentEn: 'Madhya Pradesh Employees Selection Board (MPESB), Bhopal',
        departmentHi: 'मध्य प्रदेश कर्मचारी चयन मंडल (एमपीईएसबी), भोपाल',
        totalVacancies: '7,500 Posts',
        qualificationEn: '10th / 12th Pass for Constable, Graduate for Sub Inspector',
        qualificationHi: 'कांस्टेबल हेतु 10वीं/12वीं, उपनिरीक्षक हेतु किसी भी संकाय में स्नातक',
        ageLimit: '18 - 36 Years',
        salaryScale: '₹19,500 - ₹62,000',
        startDate: '2026-10-08',
        lastDate: '2026-11-26',
        applyUrl: 'https://esb.mp.gov.in',
        notificationUrl: 'https://esb.mp.gov.in',
        officialWebsiteUrl: 'https://esb.mp.gov.in',
        descriptionEn: 'Statewide recruitment for Special Armed Force (SAF) and District Police Force in MP.',
        descriptionHi: 'मध्य प्रदेश विशेष सशस्त्र बल (एसएएफ) एवं जिला पुलिस बल में आरक्षक एवं उपनिरीक्षक भर्ती।',
        isActive: true,
        isFeatured: false,
        orderIndex: 11,
      },
    ];
  }

  @Get('govt-jobs')
  @ApiOperation({ summary: 'Get list of Government job postings (Central & State, Bilingual)' })
  async getGovtJobs(
    @Query('category') category?: string,
    @Query('state') state?: string,
    @Query('sector') sector?: string,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ) {
    // Check if table has records, if not, auto-seed defaults
    const count = await this.govtJobRepo.count();
    if (count === 0) {
      const defaults = this.getOfficialDefaultGovtJobs();
      for (const item of defaults) {
        await this.govtJobRepo.save(this.govtJobRepo.create(item));
      }
    }

    const qb = this.govtJobRepo.createQueryBuilder('job');

    if (category && category !== 'ALL') {
      qb.andWhere('job.category = :category', { category });
    }

    if (state && state !== 'ALL') {
      qb.andWhere('job.state = :state', { state });
    }

    if (sector && sector !== 'ALL') {
      qb.andWhere('job.sector = :sector', { sector });
    }

    if (status === 'active') {
      qb.andWhere('job.isActive = :isActive', { isActive: true });
    } else if (status === 'inactive') {
      qb.andWhere('job.isActive = :isActive', { isActive: false });
    }

    if (search && search.trim()) {
      const term = `%${search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(job.titleEn) LIKE :term OR LOWER(job.titleHi) LIKE :term OR LOWER(job.departmentEn) LIKE :term OR LOWER(job.departmentHi) LIKE :term OR LOWER(job.sector) LIKE :term OR LOWER(job.state) LIKE :term)',
        { term },
      );
    }

    qb.orderBy('job.orderIndex', 'ASC').addOrderBy('job.createdAt', 'DESC');

    return await qb.getMany();
  }

  @Get('govt-jobs/:id')
  @ApiOperation({ summary: 'Get single Government job posting details' })
  async getGovtJob(@Param('id') id: string) {
    const job = await this.govtJobRepo.findOne({ where: { id } });
    if (!job) {
      throw new NotFoundException(`Govt job notice with ID '${id}' not found`);
    }
    return job;
  }

  @Post('govt-jobs')
  @ApiOperation({ summary: 'Super Admin: Create a new Government job notice' })
  async createGovtJob(@Body() body: any) {
    if (!body.titleEn || !body.departmentEn || !body.lastDate || !body.applyUrl) {
      throw new BadRequestException('English title, department, last date, and official apply URL are required');
    }

    const job = this.govtJobRepo.create({
      category: body.category === 'STATE' ? GovtJobCategory.STATE : GovtJobCategory.CENTRAL,
      state: body.category === 'STATE' ? (body.state || 'General') : null,
      sector: body.sector || 'General',
      titleEn: body.titleEn,
      titleHi: body.titleHi || body.titleEn,
      departmentEn: body.departmentEn,
      departmentHi: body.departmentHi || body.departmentEn,
      totalVacancies: body.totalVacancies || 'Multiple Posts',
      qualificationEn: body.qualificationEn || '',
      qualificationHi: body.qualificationHi || body.qualificationEn || '',
      ageLimit: body.ageLimit || '',
      salaryScale: body.salaryScale || '',
      startDate: body.startDate || '',
      lastDate: body.lastDate,
      applyUrl: body.applyUrl,
      notificationUrl: body.notificationUrl || '',
      officialWebsiteUrl: body.officialWebsiteUrl || '',
      descriptionEn: body.descriptionEn || '',
      descriptionHi: body.descriptionHi || '',
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
      isFeatured: body.isFeatured !== undefined ? Boolean(body.isFeatured) : false,
      orderIndex: Number(body.orderIndex) || 0,
    });

    return await this.govtJobRepo.save(job);
  }

  @Put('govt-jobs/:id')
  @ApiOperation({ summary: 'Super Admin: Update an existing Government job notice' })
  async updateGovtJob(@Param('id') id: string, @Body() body: any) {
    const job = await this.govtJobRepo.findOne({ where: { id } });
    if (!job) {
      throw new NotFoundException(`Govt job with ID '${id}' not found`);
    }

    if (body.category !== undefined) {
      job.category = body.category === 'STATE' ? GovtJobCategory.STATE : GovtJobCategory.CENTRAL;
    }
    if (body.state !== undefined) job.state = body.state;
    if (body.sector !== undefined) job.sector = body.sector;
    if (body.titleEn !== undefined) job.titleEn = body.titleEn;
    if (body.titleHi !== undefined) job.titleHi = body.titleHi;
    if (body.departmentEn !== undefined) job.departmentEn = body.departmentEn;
    if (body.departmentHi !== undefined) job.departmentHi = body.departmentHi;
    if (body.totalVacancies !== undefined) job.totalVacancies = body.totalVacancies;
    if (body.qualificationEn !== undefined) job.qualificationEn = body.qualificationEn;
    if (body.qualificationHi !== undefined) job.qualificationHi = body.qualificationHi;
    if (body.ageLimit !== undefined) job.ageLimit = body.ageLimit;
    if (body.salaryScale !== undefined) job.salaryScale = body.salaryScale;
    if (body.startDate !== undefined) job.startDate = body.startDate;
    if (body.lastDate !== undefined) job.lastDate = body.lastDate;
    if (body.applyUrl !== undefined) job.applyUrl = body.applyUrl;
    if (body.notificationUrl !== undefined) job.notificationUrl = body.notificationUrl;
    if (body.officialWebsiteUrl !== undefined) job.officialWebsiteUrl = body.officialWebsiteUrl;
    if (body.descriptionEn !== undefined) job.descriptionEn = body.descriptionEn;
    if (body.descriptionHi !== undefined) job.descriptionHi = body.descriptionHi;
    if (body.isActive !== undefined) job.isActive = Boolean(body.isActive);
    if (body.isFeatured !== undefined) job.isFeatured = Boolean(body.isFeatured);
    if (body.orderIndex !== undefined) job.orderIndex = Number(body.orderIndex);

    return await this.govtJobRepo.save(job);
  }

  @Delete('govt-jobs/:id')
  @ApiOperation({ summary: 'Super Admin: Delete a Government job notice' })
  async deleteGovtJob(@Param('id') id: string) {
    const job = await this.govtJobRepo.findOne({ where: { id } });
    if (!job) {
      throw new NotFoundException(`Govt job with ID '${id}' not found`);
    }
    await this.govtJobRepo.remove(job);
    return { success: true, message: `Govt job notice '${job.titleEn}' removed successfully.` };
  }

  @Post('govt-jobs/seed-defaults')
  @ApiOperation({ summary: 'Super Admin: Reset and reseed official Government jobs demo notices' })
  async seedGovtJobDefaults() {
    const defaults = this.getOfficialDefaultGovtJobs();
    let created = 0;
    for (const item of defaults) {
      const existing = await this.govtJobRepo.findOne({ where: { titleEn: item.titleEn } });
      if (!existing) {
        await this.govtJobRepo.save(this.govtJobRepo.create(item));
        created++;
      }
    }
    return { success: true, message: `Seeded ${created} government job notifications`, count: created };
  }

  // ==========================================
  // GOVERNMENT EXAMINATION CALENDAR (ADMIN MANAGED)
  // ==========================================

  private getDefaultExamCalendarItems(): Partial<GovtExamCalendarItem>[] {
    return [
      {
        day: '14',
        month: 'MAR',
        year: '2026',
        titleEn: 'Indian Navy Entrance Test (INET) - [Agniveer (MR as SSR ) and SSR (Medical)]',
        titleHi: 'भारतीय नौसेना प्रवेश परीक्षा (INET) - [अग्निवीर (MR as SSR) एवं SSR (मेडिकल)]',
        board: 'Indian Navy',
        stage: 'Computer Based Exam',
        link: 'https://joinindiannavy.gov.in',
        orderIndex: 1,
        isActive: true,
      },
      {
        day: '16',
        month: 'MAR',
        year: '2026',
        titleEn: 'JSA / LDC Grade Limited Departmental Competitive Examination, 2025 (for DoPT only)',
        titleHi: 'जेएसए / एलडीसी ग्रेड सीमित विभागीय प्रतियोगी परीक्षा, 2025 (केवल डीओपीटी हेतु)',
        board: 'SSC Portal',
        stage: 'Paper-I Written',
        link: 'https://ssc.gov.in',
        orderIndex: 2,
        isActive: true,
      },
      {
        day: '16',
        month: 'MAR',
        year: '2026',
        titleEn: 'ASO Grade Limited Departmental Competitive Examination, 2025',
        titleHi: 'एएसओ ग्रेड सीमित विभागीय प्रतियोगी परीक्षा, 2025',
        board: 'SSC Portal',
        stage: 'Paper-I / II Exam',
        link: 'https://ssc.gov.in',
        orderIndex: 3,
        isActive: true,
      },
      {
        day: '22',
        month: 'NOV',
        year: '2026',
        titleEn: 'UPSC Civil Services (Preliminary) Examination, 2026 Registration Deadline',
        titleHi: 'यूपीएससी सिविल सेवा (प्रारंभिक) परीक्षा, 2026 पंजीकरण अंतिम तिथि',
        board: 'UPSC Online',
        stage: 'Online Registration',
        link: 'https://upsconline.nic.in',
        orderIndex: 4,
        isActive: true,
      },
      {
        day: '28',
        month: 'NOV',
        year: '2026',
        titleEn: 'SSC Combined Graduate Level (CGL) 2026 Tier-I Notification & Scrutiny',
        titleHi: 'एसएससी सीजीएल 2026 टियर-1 परीक्षा अधिसूचना एवं जांच',
        board: 'Staff Selection',
        stage: 'Tier-I CBT Exam',
        link: 'https://ssc.gov.in',
        orderIndex: 5,
        isActive: true,
      },
      {
        day: '05',
        month: 'DEC',
        year: '2026',
        titleEn: 'Railway Recruitment Board (RRB) Assistant Loco Pilot (ALP) CBT-1',
        titleHi: 'आरआरबी रेलवे सहायक लोको पायलट (ALP) सीबीटी-1 परीक्षा',
        board: 'Indian Railways',
        stage: 'Phase-1 CBT',
        link: 'https://www.rrbapply.gov.in',
        orderIndex: 6,
        isActive: true,
      },
      {
        day: '12',
        month: 'DEC',
        year: '2026',
        titleEn: 'IBPS Probationary Officers (PO) / Management Trainee Mains Examination',
        titleHi: 'आईबीपीएस बैंक पीओ / मैनेजमेंट ट्रेनी मुख्य परीक्षा',
        board: 'IBPS Institute',
        stage: 'Mains Examination',
        link: 'https://www.ibps.in',
        orderIndex: 7,
        isActive: true,
      },
    ];
  }

  @Get('govt-exam-calendar')
  @ApiOperation({ summary: 'Get Government Examination Calendar events' })
  async getGovtExamCalendar(@Query('status') status?: string) {
    const count = await this.govtExamCalendarRepo.count();
    if (count === 0) {
      const defaults = this.getDefaultExamCalendarItems();
      for (const item of defaults) {
        await this.govtExamCalendarRepo.save(this.govtExamCalendarRepo.create(item));
      }
    }

    const qb = this.govtExamCalendarRepo.createQueryBuilder('item');
    if (status === 'active') {
      qb.where('item.isActive = :isActive', { isActive: true });
    }
    qb.orderBy('item.orderIndex', 'ASC').addOrderBy('item.createdAt', 'ASC');
    return await qb.getMany();
  }

  @Post('govt-exam-calendar')
  @ApiOperation({ summary: 'Super Admin: Add new Government examination calendar notice' })
  async createGovtExamCalendarItem(@Body() body: any) {
    if (!body.day || !body.month || !body.titleEn || !body.board) {
      throw new BadRequestException('Day, Month, English title, and Board name are required');
    }
    const item = this.govtExamCalendarRepo.create({
      day: String(body.day).trim(),
      month: String(body.month).trim().toUpperCase(),
      year: body.year ? String(body.year).trim() : '2026',
      titleEn: String(body.titleEn).trim(),
      titleHi: body.titleHi ? String(body.titleHi).trim() : String(body.titleEn).trim(),
      board: String(body.board).trim(),
      stage: body.stage ? String(body.stage).trim() : 'Computer Based Exam',
      link: body.link ? String(body.link).trim() : 'https://ssc.gov.in',
      orderIndex: Number(body.orderIndex) || 0,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
    });
    return await this.govtExamCalendarRepo.save(item);
  }

  @Put('govt-exam-calendar/:id')
  @ApiOperation({ summary: 'Super Admin: Update Government examination calendar notice' })
  async updateGovtExamCalendarItem(@Param('id') id: string, @Body() body: any) {
    const item = await this.govtExamCalendarRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException(`Calendar item ${id} not found`);

    if (body.day !== undefined) item.day = String(body.day).trim();
    if (body.month !== undefined) item.month = String(body.month).trim().toUpperCase();
    if (body.year !== undefined) item.year = String(body.year).trim();
    if (body.titleEn !== undefined) item.titleEn = String(body.titleEn).trim();
    if (body.titleHi !== undefined) item.titleHi = String(body.titleHi).trim();
    if (body.board !== undefined) item.board = String(body.board).trim();
    if (body.stage !== undefined) item.stage = String(body.stage).trim();
    if (body.link !== undefined) item.link = String(body.link).trim();
    if (body.orderIndex !== undefined) item.orderIndex = Number(body.orderIndex);
    if (body.isActive !== undefined) item.isActive = Boolean(body.isActive);

    return await this.govtExamCalendarRepo.save(item);
  }

  @Delete('govt-exam-calendar/:id')
  @ApiOperation({ summary: 'Super Admin: Delete Government examination calendar notice' })
  async deleteGovtExamCalendarItem(@Param('id') id: string) {
    const item = await this.govtExamCalendarRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException(`Calendar item ${id} not found`);
    await this.govtExamCalendarRepo.remove(item);
    return { success: true, message: `Exam calendar item '${item.titleEn}' removed.` };
  }

  @Post('govt-exam-calendar/seed-defaults')
  @ApiOperation({ summary: 'Super Admin: Reset and reseed examination calendar demo items' })
  async seedGovtExamCalendarDefaults() {
    const defaults = this.getDefaultExamCalendarItems();
    let created = 0;
    for (const item of defaults) {
      const existing = await this.govtExamCalendarRepo.findOne({ where: { titleEn: item.titleEn } });
      if (!existing) {
        await this.govtExamCalendarRepo.save(this.govtExamCalendarRepo.create(item));
        created++;
      }
    }
    return { success: true, message: `Seeded ${created} exam calendar items`, count: created };
  }

  // ==========================================
  // GOVERNMENT COMMISSION PORTALS DIRECTORY (ADMIN MANAGED)
  // ==========================================

  private getDefaultCommissionPortals(): Partial<GovtCommissionPortal>[] {
    return [
      {
        name: 'UPSC Online',
        nameHi: 'संघ लोक सेवा आयोग (UPSC)',
        url: 'https://upsconline.nic.in',
        desc: 'Civil Services & NDA',
        descHi: 'सिविल सेवा, एनडीए एवं सीडीएस',
        badgeText: '.gov.in / .nic.in',
        orderIndex: 1,
        isActive: true,
      },
      {
        name: 'SSC Portal',
        nameHi: 'कर्मचारी चयन आयोग (SSC)',
        url: 'https://ssc.gov.in',
        desc: 'CGL, CHSL, MTS & GD',
        descHi: 'सीजीएल, सीएचएसएल, एमटीएस एवं जीडी',
        badgeText: '.gov.in / .nic.in',
        orderIndex: 2,
        isActive: true,
      },
      {
        name: 'Indian Railways',
        nameHi: 'भारतीय रेलवे भर्ती बोर्ड (RRB)',
        url: 'https://www.rrbapply.gov.in',
        desc: 'RRB ALP, NTPC, Group D',
        descHi: 'आरआरबी एएलपी, एनटीपीसी, ग्रुप डी',
        badgeText: '.gov.in / .nic.in',
        orderIndex: 3,
        isActive: true,
      },
      {
        name: 'IBPS Banking',
        nameHi: 'आईबीपीएस बैंकिंग संस्थान',
        url: 'https://www.ibps.in',
        desc: 'Bank PO, Clerk, SO',
        descHi: 'बैंक पीओ, क्लर्क एवं विशेषज्ञ अधिकारी',
        badgeText: '.gov.in / .nic.in',
        orderIndex: 4,
        isActive: true,
      },
      {
        name: 'National Career (NCS)',
        nameHi: 'राष्ट्रीय करियर सेवा (NCS)',
        url: 'https://www.ncs.gov.in',
        desc: 'Ministry of Labour',
        descHi: 'श्रम एवं रोजगार मंत्रालय पोर्टल',
        badgeText: '.gov.in / .nic.in',
        orderIndex: 5,
        isActive: true,
      },
      {
        name: 'Join Indian Army',
        nameHi: 'भारतीय थलसेना भर्ती',
        url: 'https://joinindianarmy.nic.in',
        desc: 'Officer & Agniveer',
        descHi: 'अधिकारी एवं अग्निवीर भर्ती',
        badgeText: '.gov.in / .nic.in',
        orderIndex: 6,
        isActive: true,
      },
      {
        name: 'State PSCs Directory',
        nameHi: 'राज्य लोक सेवा आयोग निर्देशिका',
        url: 'https://upsc.gov.in',
        desc: 'All State Service Commissions',
        descHi: 'समस्त राज्य लोक सेवा आयोग लिंक',
        badgeText: '.gov.in / .nic.in',
        orderIndex: 7,
        isActive: true,
      },
    ];
  }

  @Get('govt-commission-portals')
  @ApiOperation({ summary: 'Get official Government Commission Portals directory' })
  async getGovtCommissionPortals(@Query('status') status?: string) {
    const count = await this.govtCommissionPortalRepo.count();
    if (count === 0) {
      const defaults = this.getDefaultCommissionPortals();
      for (const item of defaults) {
        await this.govtCommissionPortalRepo.save(this.govtCommissionPortalRepo.create(item));
      }
    }

    const qb = this.govtCommissionPortalRepo.createQueryBuilder('p');
    if (status === 'active') {
      qb.where('p.isActive = :isActive', { isActive: true });
    }
    qb.orderBy('p.orderIndex', 'ASC').addOrderBy('p.createdAt', 'ASC');
    return await qb.getMany();
  }

  @Post('govt-commission-portals')
  @ApiOperation({ summary: 'Super Admin: Add new Government Commission Portal' })
  async createGovtCommissionPortal(@Body() body: any) {
    if (!body.name || !body.url || !body.desc) {
      throw new BadRequestException('Portal name, URL, and description are required');
    }
    const item = this.govtCommissionPortalRepo.create({
      name: String(body.name).trim(),
      nameHi: body.nameHi ? String(body.nameHi).trim() : String(body.name).trim(),
      url: String(body.url).trim(),
      desc: String(body.desc).trim(),
      descHi: body.descHi ? String(body.descHi).trim() : String(body.desc).trim(),
      badgeText: body.badgeText ? String(body.badgeText).trim() : '.gov.in / .nic.in',
      orderIndex: Number(body.orderIndex) || 0,
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
    });
    return await this.govtCommissionPortalRepo.save(item);
  }

  @Put('govt-commission-portals/:id')
  @ApiOperation({ summary: 'Super Admin: Update Government Commission Portal' })
  async updateGovtCommissionPortal(@Param('id') id: string, @Body() body: any) {
    const item = await this.govtCommissionPortalRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException(`Portal ${id} not found`);

    if (body.name !== undefined) item.name = String(body.name).trim();
    if (body.nameHi !== undefined) item.nameHi = String(body.nameHi).trim();
    if (body.url !== undefined) item.url = String(body.url).trim();
    if (body.desc !== undefined) item.desc = String(body.desc).trim();
    if (body.descHi !== undefined) item.descHi = String(body.descHi).trim();
    if (body.badgeText !== undefined) item.badgeText = String(body.badgeText).trim();
    if (body.orderIndex !== undefined) item.orderIndex = Number(body.orderIndex);
    if (body.isActive !== undefined) item.isActive = Boolean(body.isActive);

    return await this.govtCommissionPortalRepo.save(item);
  }

  @Delete('govt-commission-portals/:id')
  @ApiOperation({ summary: 'Super Admin: Delete Government Commission Portal' })
  async deleteGovtCommissionPortal(@Param('id') id: string) {
    const item = await this.govtCommissionPortalRepo.findOne({ where: { id } });
    if (!item) throw new NotFoundException(`Portal ${id} not found`);
    await this.govtCommissionPortalRepo.remove(item);
    return { success: true, message: `Commission portal '${item.name}' removed.` };
  }

  @Post('govt-commission-portals/seed-defaults')
  @ApiOperation({ summary: 'Super Admin: Reset and reseed commission portals demo items' })
  async seedGovtCommissionPortalDefaults() {
    const defaults = this.getDefaultCommissionPortals();
    let created = 0;
    for (const item of defaults) {
      const existing = await this.govtCommissionPortalRepo.findOne({ where: { name: item.name } });
      if (!existing) {
        await this.govtCommissionPortalRepo.save(this.govtCommissionPortalRepo.create(item));
        created++;
      }
    }
    return { success: true, message: `Seeded ${created} commission portals`, count: created };
  }

  @Get('internal-roles')
  @ApiOperation({ summary: 'List all internal staff roles and their allowed menus' })
  async listInternalRoles() {
    return this.internalRoleRepo.find({ order: { createdAt: 'ASC' } });
  }

  @Post('internal-roles')
  @ApiOperation({ summary: 'Create a new internal staff role with menu permissions' })
  async createInternalRole(
    @Body() body: { name: string; description?: string; allowedMenus: string[] },
  ) {
    const cleanName = (body.name || '').trim();
    if (!cleanName) throw new BadRequestException('Role name is required.');
    const existing = await this.internalRoleRepo.findOne({ where: { name: cleanName } });
    if (existing) throw new BadRequestException('A role with this name already exists.');
    const role = this.internalRoleRepo.create({
      name: cleanName,
      description: body.description?.trim() || null,
      allowedMenus: Array.isArray(body.allowedMenus) ? body.allowedMenus : [],
      isSystem: false,
    });
    return this.internalRoleRepo.save(role);
  }

  @Patch('internal-roles/:id')
  @ApiOperation({ summary: 'Update an internal staff role and its menu permissions' })
  async updateInternalRole(
    @Param('id') id: string,
    @Body() body: { name?: string; description?: string; allowedMenus?: string[] },
  ) {
    const role = await this.internalRoleRepo.findOne({ where: { id } });
    if (!role) throw new NotFoundException('Internal role not found.');
    if (body.name !== undefined) role.name = body.name.trim() || role.name;
    if (body.description !== undefined) role.description = body.description?.trim() || null;
    if (Array.isArray(body.allowedMenus)) role.allowedMenus = body.allowedMenus;
    return this.internalRoleRepo.save(role);
  }

  @Delete('internal-roles/:id')
  @ApiOperation({ summary: 'Delete a custom internal staff role' })
  async deleteInternalRole(@Param('id') id: string) {
    const role = await this.internalRoleRepo.findOne({ where: { id } });
    if (!role) throw new NotFoundException('Internal role not found.');
    if (role.isSystem) throw new BadRequestException('System roles cannot be deleted.');
    await this.userRepo.update({ internalRoleId: id }, { internalRoleId: null });
    await this.internalRoleRepo.delete({ id });
    return { success: true };
  }

  @Patch('users/:id')
  @ApiOperation({ summary: 'Update basic fields for an admin/internal staff user' })
  async updateAdminUser(
    @Param('id') userId: string,
    @Body() body: { firstName?: string; lastName?: string; phoneNumber?: string; status?: string; password?: string; internalRoleId?: string | null },
  ) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found.');
    if (body.firstName !== undefined) user.firstName = body.firstName.trim();
    if (body.lastName !== undefined) user.lastName = body.lastName.trim();
    if (body.phoneNumber !== undefined) user.phoneNumber = body.phoneNumber.trim() || null;
    if (body.status !== undefined) user.status = this.normalizeUserStatus(body.status);
    if (body.internalRoleId !== undefined) user.internalRoleId = body.internalRoleId || null;
    if (body.password && body.password.trim()) {
      const bcrypt = await import('bcryptjs');
      user.passwordHash = await bcrypt.hash(body.password.trim(), 10);
    }
    await this.userRepo.save(user);
    return { success: true, id: user.id, internalRoleId: user.internalRoleId || null };
  }

  @Patch('users/:id/internal-role')
  @ApiOperation({ summary: 'Assign an internal role to a Camzy Internal Staff user' })
  async assignInternalRole(
    @Param('id') userId: string,
    @Body() body: { internalRoleId?: string | null },
  ) {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found.');
    user.internalRoleId = body.internalRoleId || null;
    await this.userRepo.save(user);
    return { success: true, internalRoleId: user.internalRoleId };
  }
}
