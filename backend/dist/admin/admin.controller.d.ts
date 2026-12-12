import { Repository } from 'typeorm';
import { AppConfigDto, AppConfigService } from './app-config.service';
import { JobPosting, JobStatus } from '../jobs/entities/job-posting.entity';
import { Tenant, TenantType, TenantStatus } from '../tenants/entities/tenant.entity';
import { Candidate } from '../candidates/entities/candidate.entity';
import { JobApplication } from '../applications/entities/job-application.entity';
import { TenantSubscription, SubscriptionStatus } from '../subscriptions/entities/tenant-subscription.entity';
import { SubscriptionPlan, PlanCode } from '../subscriptions/entities/subscription-plan.entity';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';
import { BillingTransaction } from '../subscriptions/entities/billing-transaction.entity';
import { Location } from './entities/location.entity';
import { SkillKeyword } from './entities/skill-keyword.entity';
import { ExperienceRange } from './entities/experience-range.entity';
import { SystemTaxonomy } from './entities/system-taxonomy.entity';
import { CmsPage } from './entities/cms-page.entity';
import { BlogPost, BlogCategory } from './entities/blog-post.entity';
import { SeoConfig } from './entities/seo-config.entity';
import { FaqItem } from './entities/faq-item.entity';
import { EmailBroadcast } from './entities/email-broadcast.entity';
import { RestrictedDomain } from './entities/restricted-domain.entity';
import { LoginActivity } from './entities/login-activity.entity';
import { GovtJob } from './entities/govt-job.entity';
import { GovtExamCalendarItem } from './entities/govt-exam-calendar.entity';
import { GovtCommissionPortal } from './entities/govt-commission-portal.entity';
import { DemoRequest, DemoRequestStatus } from './entities/demo-request.entity';
import { MailService } from '../mail/mail.service';
export declare class AdminController {
    private readonly appConfigService;
    private readonly jobRepo;
    private readonly tenantRepo;
    private readonly candidateRepo;
    private readonly appRepo;
    private readonly subRepo;
    private readonly planRepo;
    private readonly txnRepo;
    private readonly userRepo;
    private readonly locationRepo;
    private readonly skillRepo;
    private readonly expRangeRepo;
    private readonly taxonomyRepo;
    private readonly cmsRepo;
    private readonly blogPostRepo;
    private readonly blogCatRepo;
    private readonly seoRepo;
    private readonly faqRepo;
    private readonly broadcastRepo;
    private readonly domainRepo;
    private readonly loginActivityRepo;
    private readonly govtJobRepo;
    private readonly govtExamCalendarRepo;
    private readonly govtCommissionPortalRepo;
    private readonly demoRequestRepo;
    private readonly mailService;
    constructor(appConfigService: AppConfigService, jobRepo: Repository<JobPosting>, tenantRepo: Repository<Tenant>, candidateRepo: Repository<Candidate>, appRepo: Repository<JobApplication>, subRepo: Repository<TenantSubscription>, planRepo: Repository<SubscriptionPlan>, txnRepo: Repository<BillingTransaction>, userRepo: Repository<User>, locationRepo: Repository<Location>, skillRepo: Repository<SkillKeyword>, expRangeRepo: Repository<ExperienceRange>, taxonomyRepo: Repository<SystemTaxonomy>, cmsRepo: Repository<CmsPage>, blogPostRepo: Repository<BlogPost>, blogCatRepo: Repository<BlogCategory>, seoRepo: Repository<SeoConfig>, faqRepo: Repository<FaqItem>, broadcastRepo: Repository<EmailBroadcast>, domainRepo: Repository<RestrictedDomain>, loginActivityRepo: Repository<LoginActivity>, govtJobRepo: Repository<GovtJob>, govtExamCalendarRepo: Repository<GovtExamCalendarItem>, govtCommissionPortalRepo: Repository<GovtCommissionPortal>, demoRequestRepo: Repository<DemoRequest>, mailService: MailService);
    getDashboardMetrics(): Promise<{
        totalJobs: number;
        totalCompanies: number;
        totalConsultancies: number;
        totalCandidates: number;
        totalApplications: number;
        activeSubscriptions: number;
        totalResumeDownloads: number;
        totalTeamSeats: number;
        totalRevenue: number;
        monthlyRevenue: number;
        totalDemoRequests: number;
        pendingDemoRequests: number;
    }>;
    getTransactions(): Promise<BillingTransaction[]>;
    getAllTenants(): Promise<{
        id: string;
        name: string;
        slug: string;
        industry: string;
        website: string;
        description: string;
        logoUrl: string;
        gstNumber: string;
        cin: string;
        taxId: string;
        gstCertificateUrl: string;
        type: TenantType;
        status: TenantStatus;
        isVerified: boolean;
        planCode: string;
        planName: string;
        subscriptionStatus: SubscriptionStatus;
        currentPeriodStart: Date;
        currentPeriodEnd: Date;
        daysRemaining: number;
        maxActiveJobs: number;
        maxResumeDownloads: number;
        resumeDownloadsUsed: number;
        maxTeamSeats: number;
        maxCandidateInvites: number;
        candidateInvitesUsed: number;
        maxFeaturedJobs: number;
        featuredJobsUsed: number;
        activeJobsCount: number;
        usersCount: number;
        createdAt: string;
    }[]>;
    upgradeTenantPlan(id: string, body: {
        planCode: PlanCode;
    }): Promise<{
        message: string;
        tenantId: string;
        planCode: string;
        maxActiveJobs: number;
        maxResumeDownloads: number;
        maxTeamSeats: number;
        maxCandidateInvites: number;
        maxFeaturedJobs: number;
    }>;
    updateTenantStatus(id: string, body: {
        status?: TenantStatus | string;
    }): Promise<Tenant>;
    updateTenant(id: string, body: {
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
    }): Promise<Tenant>;
    deleteTenant(id: string, deleteUsers?: string): Promise<{
        success: boolean;
        id: string;
    }>;
    getAppConfig(): AppConfigDto;
    updateAppConfig(body: Partial<AppConfigDto>): Promise<AppConfigDto>;
    getLocations(query?: string, popular?: string, includeInactive?: string): Promise<Location[]>;
    createLocation(body: Partial<Location>): Promise<Location>;
    updateLocation(id: string, body: Partial<Location>): Promise<Location>;
    deleteLocation(id: string): Promise<{
        success: boolean;
    }>;
    getSkills(): Promise<SkillKeyword[]>;
    suggestSkills(query?: string): Promise<{
        query: string;
        suggestions: string[];
        clusters: any[];
    }>;
    createSkill(body: {
        name: string;
        category?: string;
        keywords: string[];
    }): Promise<SkillKeyword>;
    updateSkill(id: string, body: Partial<SkillKeyword>): Promise<SkillKeyword>;
    deleteSkill(id: string): Promise<{
        success: boolean;
    }>;
    getExperienceRanges(): Promise<ExperienceRange[]>;
    createExperienceRange(body: Partial<ExperienceRange>): Promise<ExperienceRange>;
    updateExperienceRange(id: string, body: Partial<ExperienceRange>): Promise<ExperienceRange>;
    deleteExperienceRange(id: string): Promise<{
        success: boolean;
    }>;
    getUserProfiles(role?: string, search?: string): Promise<{
        id: string;
        email: string;
        firstName: string;
        lastName: string;
        name: string;
        role: UserRole;
        status: UserStatus;
        tenantId: string;
        companyName: string;
        candidateId: string;
        headline: string;
        currentTitle: string;
        summary: string;
        experienceYears: number;
        currentSalary: number;
        expectedSalary: number;
        noticePeriod: string;
        preferredLocations: string[];
        skills: string[];
        resumeUrl: string;
        resumes: {
            id: string;
            title: string;
            resumeUrl: string;
            url?: string;
            isDefault?: boolean;
            uploadedAt?: string;
        }[];
        hasResume: boolean;
        visibility: string;
        socialLinks: {
            github?: string;
            linkedin?: string;
            website?: string;
        };
        experience: {
            id?: string;
            designation: string;
            companyName: string;
            isCurrentJob?: boolean;
            startDate?: string;
            endDate?: string;
            noticePeriod?: string;
            location?: string;
            jobSummary?: string;
            rolesAndResponsibilities?: string;
        }[];
        education: {
            id?: string;
            degree: string;
            fieldOfStudy?: string;
            institution: string;
            startYear?: string;
            endYear?: string;
            grade?: string;
        }[];
        certifications: {
            id?: string;
            title: string;
            issuingOrganization: string;
            issueDate?: string;
            expiryDate?: string;
            credentialUrl?: string;
        }[];
        projects: {
            id?: string;
            projectTitle: string;
            client?: string;
            role?: string;
            projectDescription?: string;
            technologies?: string[];
            projectUrl?: string;
        }[];
        languages: {
            language: string;
            proficiency: "BASIC" | "CONVERSATIONAL" | "FLUENT" | "NATIVE";
        }[];
        experienceCount: number;
        educationCount: number;
        phone: string;
        avatarUrl: string;
        isEmailVerified: boolean;
        isPhoneVerified: boolean;
        lastLoginAt: Date;
        createdAt: Date;
    }[]>;
    createUser(body: any): Promise<User>;
    private normalizeUserStatus;
    updateUserStatus(id: string, body: {
        status: string;
    }): Promise<User>;
    resetUserPassword(id: string, body: {
        password?: string;
        newPassword?: string;
    }): Promise<{
        success: boolean;
        message: string;
    }>;
    updateUser(id: string, body: any): Promise<User>;
    deleteUser(id: string): Promise<{
        success: boolean;
        id: string;
    }>;
    getAllJobsAcrossCompanies(tenantId?: string, search?: string): Promise<{
        id: any;
        title: any;
        description: any;
        companyName: any;
        tenantId: any;
        category: any;
        employmentType: any;
        experienceLevel: any;
        locationCity: any;
        locationState: any;
        locationCountry: any;
        location: string;
        status: any;
        isFeatured: any;
        isRemote: any;
        minExperience: any;
        maxExperience: any;
        salaryMin: any;
        salaryMax: any;
        skills: any;
        applicationCount: any;
        createdAt: any;
        expiresAt: any;
    }[]>;
    postJobAsCompany(body: any): Promise<JobPosting>;
    updateJobStatus(id: string, body: {
        status?: any;
        isFeatured?: boolean;
        expiresAt?: string | Date;
    }): Promise<JobPosting>;
    bulkRenewJobs(body: {
        days?: number;
        jobIds?: string[];
    }): Promise<{
        success: boolean;
        affected: number;
        newExpiresAt: Date;
        days: number;
        message: string;
    }>;
    updateJobExpiry(id: string, body: {
        expiresAt: string | Date;
    }): Promise<{
        success: boolean;
        id: string;
        expiresAt: Date;
        status: JobStatus;
    }>;
    updateJobAsAdmin(id: string, body: any): Promise<JobPosting>;
    deleteJobAsAdmin(id: string): Promise<{
        success: boolean;
        id: string;
    }>;
    getAllCompanies(): Promise<{
        id: string;
        name: string;
        slug: string;
        type: TenantType;
        industry: string;
        website: string;
        description: string;
        logoUrl: string;
        gstNumber: string;
        cin: string;
        taxId: string;
        gstCertificateUrl: string;
        status: TenantStatus;
        isVerified: boolean;
        planId: string;
        planName: string;
        planCode: string;
        subscriptionStatus: SubscriptionStatus;
        currentPeriodStart: Date;
        currentPeriodEnd: Date;
        daysRemaining: number;
        maxJobs: number;
        maxActiveJobs: number;
        activeJobs: number;
        activeJobsCount: number;
        resumeDownloadsUsed: number;
        resumeDownloadsLimit: number;
        maxResumeDownloads: number;
        candidateInvitesUsed: number;
        candidateInvitesLimit: number;
        maxCandidateInvites: number;
        featuredJobsUsed: number;
        featuredJobsLimit: number;
        maxFeaturedJobs: number;
        maxTeamSeats: number;
        usersCount: number;
        createdAt: Date;
    }[]>;
    getCompanyUsers(id: string): Promise<{
        company: {
            id: string;
            name: string;
            slug: string;
            type: TenantType;
            industry: string;
            website: string;
            logoUrl: string;
            gstNumber: string;
            cin: string;
            status: TenantStatus;
            isVerified: boolean;
        };
        subscription: {
            id: string;
            status: SubscriptionStatus;
            planName: string;
            planCode: string;
            currentPeriodStart: Date;
            currentPeriodEnd: Date;
            activeJobsUsed: number;
            activeJobsLimit: number;
            resumeDownloadsUsed: number;
            resumeDownloadsLimit: number;
            candidateInvitesUsed: number;
            candidateInvitesLimit: number;
            featuredJobsUsed: number;
            featuredJobsLimit: number;
            teamSeatsLimit: number;
        };
        users: {
            id: string;
            firstName: string;
            lastName: string;
            name: string;
            email: string;
            phone: string;
            role: UserRole;
            status: UserStatus;
            avatarUrl: string;
            isEmailVerified: boolean;
            isPhoneVerified: boolean;
            lastLoginAt: Date;
            createdAt: Date;
        }[];
    }>;
    registerCompanyDirect(body: any): Promise<Tenant>;
    updateCompanyStatus(id: string, body: any): Promise<Tenant>;
    private normalizeCmsPayload;
    getCmsPages(locale?: string): Promise<CmsPage[]>;
    getCmsPageBySlug(slug: string, locale?: string, includeUnpublished?: string): Promise<import("./cms-defaults").DefaultCmsPageDefinition>;
    getCmsPageById(id: string): Promise<CmsPage>;
    createCmsPage(body: any): Promise<CmsPage>;
    updateCmsPage(id: string, body: any): Promise<CmsPage>;
    syncDefaultCmsPages(reset?: string): Promise<{
        removedDuplicates: number;
        upserted: number;
        total: number;
        pages: CmsPage[];
    }>;
    deleteCmsPage(id: string): Promise<{
        success: boolean;
    }>;
    getBlogPosts(): Promise<BlogPost[]>;
    createBlogPost(body: Partial<BlogPost>): Promise<BlogPost>;
    updateBlogPost(id: string, body: Partial<BlogPost>): Promise<BlogPost>;
    deleteBlogPost(id: string): Promise<{
        success: boolean;
    }>;
    getBlogCategories(): Promise<BlogCategory[]>;
    createBlogCategory(body: Partial<BlogCategory>): Promise<BlogCategory>;
    updateBlogCategory(id: string, body: Partial<BlogCategory>): Promise<BlogCategory>;
    deleteBlogCategory(id: string): Promise<{
        success: boolean;
    }>;
    getSeoConfigs(): Promise<SeoConfig[]>;
    saveSeoConfig(body: Partial<SeoConfig>): Promise<SeoConfig>;
    updateSeoConfig(id: string, body: Partial<SeoConfig>): Promise<SeoConfig>;
    getFaqs(audience?: string): Promise<FaqItem[]>;
    createFaq(body: Partial<FaqItem>): Promise<FaqItem>;
    updateFaq(id: string, body: Partial<FaqItem>): Promise<FaqItem>;
    deleteFaq(id: string): Promise<{
        success: boolean;
    }>;
    getBroadcasts(): Promise<EmailBroadcast[]>;
    getBroadcastSegmentStats(): Promise<{
        INACTIVE_USERS: number;
        SKILLS_JOB_EMAIL: number;
        USER_ADV_EMAIL: number;
        EMPLOYER_ADV_EMAIL: number;
        EMPLOYER_ACTIVE_COMPANIES: number;
        EMPLOYER_EXPIRED_COMPANIES: number;
    }>;
    getBroadcastRecipients(segment?: string, monthsStr?: string, skill?: string, searchId?: string, searchName?: string, searchEmail?: string, pageStr?: string, limitStr?: string): Promise<{
        recipients: any[];
        total: number;
        page: number;
        limit: number;
    }>;
    sendBroadcast(body: any): Promise<{
        recipientCount: any;
        deliveredCount: number;
        failedCount: number;
        message: string;
        id: string;
        campaignName: string;
        targetSegment: string;
        subject: string;
        htmlBody: string;
        status: string;
        sentAt: Date;
        createdAt: Date;
    }>;
    getPackages(planType?: string): Promise<SubscriptionPlan[]>;
    createPackage(body: any): Promise<SubscriptionPlan>;
    updatePackage(id: string, body: any): Promise<SubscriptionPlan>;
    deletePackage(id: string): Promise<{
        success: boolean;
    }>;
    getTaxonomies(type?: string): Promise<SystemTaxonomy[]>;
    createTaxonomy(body: Partial<SystemTaxonomy>): Promise<SystemTaxonomy>;
    updateTaxonomy(id: string, body: Partial<SystemTaxonomy>): Promise<SystemTaxonomy>;
    deleteTaxonomy(id: string): Promise<{
        success: boolean;
    }>;
    getRestrictedDomains(): Promise<RestrictedDomain[]>;
    createRestrictedDomain(body: {
        domain: string;
        description?: string;
        isActive?: boolean;
    }): Promise<RestrictedDomain>;
    updateRestrictedDomain(id: string, body: {
        domain?: string;
        description?: string;
        isActive?: boolean;
    }): Promise<RestrictedDomain>;
    deleteRestrictedDomain(id: string): Promise<{
        success: boolean;
    }>;
    seedDefaultRestrictedDomains(): Promise<{
        message: string;
        addedCount: number;
        totalCount: number;
        domains: RestrictedDomain[];
    }>;
    getLoginActivities(page?: string, limit?: string, status?: string, role?: string, method?: string, search?: string, startDate?: string, endDate?: string): Promise<{
        items: LoginActivity[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    getLoginActivityStats(): Promise<{
        totalAllTime: number;
        total24h: number;
        success24h: number;
        failed24h: number;
        uniqueUsers24h: number;
        uniqueUsersAllTime: number;
        successRate: number;
        recentFailures: LoginActivity[];
        deviceBreakdown: {
            desktop: number;
            mobile: number;
            tablet: number;
        };
    }>;
    seedDemoLoginActivities(): Promise<{
        message: string;
        count: number;
    }>;
    clearLoginActivities(days?: string): Promise<{
        message: string;
    }>;
    getDemoRequests(page?: string, limit?: string, status?: string, source?: string, search?: string): Promise<{
        data: DemoRequest[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    }>;
    getDemoRequestStats(): Promise<{
        total: number;
        pending: number;
        contacted: number;
        scheduled: number;
        completed: number;
        disqualified: number;
        demoRequests: number;
        talkToUs: number;
        contactUs: number;
    }>;
    updateDemoRequestStatus(id: string, body: {
        status: DemoRequestStatus;
        notes?: string;
    }): Promise<DemoRequest>;
    deleteDemoRequest(id: string): Promise<{
        success: boolean;
        message: string;
    }>;
    seedDemoRequests(): Promise<{
        message: string;
        count: number;
    }>;
    private getOfficialDefaultGovtJobs;
    getGovtJobs(category?: string, state?: string, sector?: string, search?: string, status?: string): Promise<GovtJob[]>;
    getGovtJob(id: string): Promise<GovtJob>;
    createGovtJob(body: any): Promise<GovtJob>;
    updateGovtJob(id: string, body: any): Promise<GovtJob>;
    deleteGovtJob(id: string): Promise<{
        success: boolean;
        message: string;
    }>;
    seedGovtJobDefaults(): Promise<{
        success: boolean;
        message: string;
        count: number;
    }>;
    private getDefaultExamCalendarItems;
    getGovtExamCalendar(status?: string): Promise<GovtExamCalendarItem[]>;
    createGovtExamCalendarItem(body: any): Promise<GovtExamCalendarItem>;
    updateGovtExamCalendarItem(id: string, body: any): Promise<GovtExamCalendarItem>;
    deleteGovtExamCalendarItem(id: string): Promise<{
        success: boolean;
        message: string;
    }>;
    seedGovtExamCalendarDefaults(): Promise<{
        success: boolean;
        message: string;
        count: number;
    }>;
    private getDefaultCommissionPortals;
    getGovtCommissionPortals(status?: string): Promise<GovtCommissionPortal[]>;
    createGovtCommissionPortal(body: any): Promise<GovtCommissionPortal>;
    updateGovtCommissionPortal(id: string, body: any): Promise<GovtCommissionPortal>;
    deleteGovtCommissionPortal(id: string): Promise<{
        success: boolean;
        message: string;
    }>;
    seedGovtCommissionPortalDefaults(): Promise<{
        success: boolean;
        message: string;
        count: number;
    }>;
}
