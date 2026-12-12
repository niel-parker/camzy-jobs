import { AdminUserProfile, AppConfig, AuthResponse, BlogCategoryItem, BlogPostItem, BroadcastRecipientResponse, CmsPageItem, CompanyDirectoryItem, CrossCompanyJobItem, DashboardMetrics, EmailBroadcastItem, ExperienceRangeItem, FaqItemData, GovtJobItem, GovtExamCalendarItemType, GovtCommissionPortalType, JobListing, LocationItem, SeoConfigItem, SkillKeywordItem, SkillSuggestionResponse, SubscriptionPackageItem, SystemTaxonomyItem, ThemeConfig, UploadResumeResponse, User, RestrictedDomainItem, AtsApplicationItem, LoginActivityStats, PaginatedLoginActivities, DemoRequestItem, DemoRequestStats, DemoRequestStatus, PaginatedDemoRequests } from './types';
export declare class JobPortalSdk {
    private baseUrl;
    private token;
    constructor(baseUrl?: string);
    getBaseUrl(): string;
    setToken(token: string | null): void;
    getToken(): string | null;
    request<T>(endpoint: string, options?: RequestInit): Promise<T>;
    login(email: string, password_hash: string): Promise<AuthResponse>;
    employerLogin(email: string, password: string): Promise<{
        requiresTwoFactor: boolean;
        requiresChannelSelection?: boolean;
        otpSent?: boolean;
        challengeToken: string;
        availableChannels: Array<'EMAIL' | 'SMS'>;
        emailChannelEnabled: boolean;
        smsChannelEnabled: boolean;
        hasEmail: boolean;
        hasPhone: boolean;
        message: string;
        maskedEmail?: string;
        maskedPhone?: string;
        emailDispatched?: boolean;
        smsDispatched?: boolean;
        expiresInSeconds: number;
    }>;
    sendEmployerTwoFactorOtp(challengeToken: string, channel: 'EMAIL' | 'SMS'): Promise<{
        success: boolean;
        channel: 'EMAIL' | 'SMS';
        message: string;
        maskedDestination?: string;
        emailDispatched?: boolean;
        smsDispatched?: boolean;
        expiresInSeconds: number;
    }>;
    verifyEmployerTwoFactor(challengeToken: string, otp: string): Promise<AuthResponse>;
    resendEmployerTwoFactorOtp(challengeToken: string, channel?: 'EMAIL' | 'SMS'): Promise<{
        success: boolean;
        channel?: 'EMAIL' | 'SMS';
        message: string;
        maskedDestination?: string;
        emailDispatched?: boolean;
        smsDispatched?: boolean;
        expiresInSeconds: number;
    }>;
    requestOtp(identifier: string): Promise<{
        success: boolean;
        message: string;
        expiresInSeconds: number;
        isEmail: boolean;
        smsDispatched?: boolean;
    }>;
    verifyOtp(identifier: string, otp: string, userId?: string): Promise<AuthResponse>;
    shareJob(shareData: {
        toEmail: string;
        senderName?: string;
        jobTitle: string;
        companyName?: string;
        jobUrl: string;
        personalNote?: string;
    }): Promise<{
        success: boolean;
        message: string;
    }>;
    getCurrentUser(): Promise<User>;
    getCandidateProfile(id: string): Promise<any>;
    updateCandidateProfile(id: string, profileData: any): Promise<any>;
    uploadResume(file: any): Promise<UploadResumeResponse>;
    uploadAvatar(file: any): Promise<{
        success: boolean;
        filename: string;
        originalName: string;
        size: number;
        mimeType: string;
        url: string;
        fullUrl: string;
    }>;
    uploadCompanyLogo(tenantId: string, file: any): Promise<{
        success: boolean;
        filename: string;
        originalName: string;
        size: number;
        mimeType: string;
        url: string;
        fullUrl: string;
    }>;
    uploadCompanyGstCertificate(tenantId: string, file: any): Promise<{
        success: boolean;
        filename: string;
        originalName: string;
        size: number;
        mimeType: string;
        url: string;
        fullUrl: string;
    }>;
    searchCandidates(params?: {
        skill?: string;
        query?: string;
        excludeKeywords?: string;
        searchIn?: string;
        noticePeriod?: string;
        city?: string;
        location?: string;
        minExp?: number;
        maxExp?: number;
        minSalary?: number;
        maxSalary?: number;
        company?: string;
        designation?: string;
        activeIn?: string;
        page?: number;
        limit?: number;
        sortBy?: string;
    }): Promise<{
        candidates: any[];
        total: number;
        page: number;
        limit: number;
        totalPages: number;
    } | any[]>;
    toggleSaveJob(candidateId: string, jobId: string): Promise<{
        saved: boolean;
        savedJobIds: string[];
    }>;
    getSavedJobs(candidateId: string): Promise<any[]>;
    inviteCandidate(data: {
        tenantId?: string;
        candidateId?: string;
        candidateIds?: string[];
        candidateEmail?: string;
        candidateEmails?: string[];
        jobId?: string;
        jobTitle?: string;
        companyName?: string;
        location?: string;
        salary?: string;
        message?: string;
        subject?: string;
        cc?: string | string[];
        bcc?: string | string[];
    }): Promise<{
        success: boolean;
        message: string;
        sentCount: number;
        failedCount: number;
        recipients?: any[];
        inviteQuota?: {
            used: number;
            limit: number;
            remaining: number;
        };
    }>;
    getActiveTheme(): Promise<ThemeConfig>;
    updateActiveTheme(themeData: Partial<ThemeConfig>): Promise<ThemeConfig>;
    resetThemeToPreset(presetId: string): Promise<ThemeConfig>;
    getAppConfig(): Promise<AppConfig>;
    updateAppConfig(config: Partial<AppConfig>): Promise<AppConfig>;
    getJobs(params?: {
        category?: string;
        query?: string;
        tenantId?: string;
        location?: string;
        experienceLevel?: string;
        minExp?: number;
        maxExp?: number;
        skills?: string;
    }): Promise<JobListing[]>;
    getJobListings(params?: {
        category?: string;
        query?: string;
        tenantId?: string;
        location?: string;
        experienceLevel?: string;
        minExp?: number;
        maxExp?: number;
        skills?: string;
    }): Promise<JobListing[]>;
    getJobById(id: string): Promise<JobListing>;
    createJob(jobData: Partial<JobListing>): Promise<JobListing>;
    repostJob(id: string, jobData: Partial<JobListing>): Promise<JobListing>;
    updateJob(id: string, jobData: Partial<JobListing>): Promise<JobListing>;
    deleteJob(id: string): Promise<{
        success: boolean;
    }>;
    featureJob(id: string): Promise<JobListing>;
    unfeatureJob(id: string): Promise<JobListing>;
    getDashboardMetrics(): Promise<DashboardMetrics>;
    getCurrentSubscription(tenantId?: string): Promise<any>;
    getBillingTransactions(tenantId?: string): Promise<any[]>;
    upgradeSubscriptionPlan(planCode: string, billingCycle?: 'monthly' | 'yearly', tenantId?: string, paymentMethod?: string): Promise<any>;
    purchaseQuotaTopup(topupType: string, tenantId?: string, paymentMethod?: string): Promise<any>;
    trackResumeDownload(candidateId?: string, tenantId?: string, actionType?: string, userId?: string): Promise<any>;
    createRazorpayOrder(payload: {
        tenantId?: string;
        planCodeOrId?: string;
        billingCycle?: 'monthly' | 'yearly';
        topupType?: string;
    }): Promise<{
        orderId: string;
        amount: number;
        currency: string;
        keyId: string;
        name: string;
        description: string;
        notes: Record<string, string>;
    }>;
    verifyRazorpayPayment(payload: {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
        tenantId?: string;
        planCodeOrId?: string;
        billingCycle?: 'monthly' | 'yearly';
        topupType?: string;
    }): Promise<any>;
    getAdminTransactions(): Promise<any[]>;
    getLocations(params?: {
        q?: string;
        popular?: boolean;
        includeInactive?: boolean;
    }): Promise<LocationItem[]>;
    createLocation(location: Partial<LocationItem>): Promise<LocationItem>;
    updateLocation(id: string, location: Partial<LocationItem>): Promise<LocationItem>;
    deleteLocation(id: string): Promise<{
        success: boolean;
    }>;
    getSkills(): Promise<SkillKeywordItem[]>;
    suggestSkills(query: string): Promise<SkillSuggestionResponse>;
    createSkill(skill: {
        name: string;
        category?: string;
        keywords: string[];
    }): Promise<SkillKeywordItem>;
    updateSkill(id: string, skill: Partial<SkillKeywordItem>): Promise<SkillKeywordItem>;
    deleteSkill(id: string): Promise<{
        success: boolean;
    }>;
    getExperienceRanges(): Promise<ExperienceRangeItem[]>;
    createExperienceRange(range: Partial<ExperienceRangeItem>): Promise<ExperienceRangeItem>;
    updateExperienceRange(id: string, range: Partial<ExperienceRangeItem>): Promise<ExperienceRangeItem>;
    deleteExperienceRange(id: string): Promise<{
        success: boolean;
    }>;
    getAdminProfiles(role?: string, search?: string): Promise<AdminUserProfile[]>;
    createAdminUser(data: any): Promise<User>;
    updateAdminUserStatus(id: string, status: string): Promise<User>;
    updateAdminUserProfile(id: string, data: any): Promise<User>;
    resetAdminUserPassword(id: string, password: string): Promise<{
        success: boolean;
        message: string;
    }>;
    deleteAdminUser(id: string): Promise<{
        success: boolean;
        id?: string;
    }>;
    getAdminJobs(params?: {
        tenantId?: string;
        search?: string;
    }): Promise<CrossCompanyJobItem[]>;
    postJobAsCompany(jobData: any): Promise<JobListing>;
    updateAdminJobStatus(id: string, status?: string, isFeatured?: boolean, expiresAt?: string): Promise<{
        success: boolean;
    }>;
    updateAdminJobExpiry(id: string, expiresAt: string): Promise<any>;
    bulkRenewAdminJobs(days?: number, jobIds?: string[]): Promise<{
        success: boolean;
        affected: number;
        newExpiresAt: string;
        message: string;
    }>;
    updateAdminJob(id: string, jobData: any): Promise<any>;
    deleteAdminJob(id: string): Promise<{
        success: boolean;
        id?: string;
    }>;
    updateAdminTenant(id: string, data: any): Promise<any>;
    deleteAdminTenant(id: string, deleteUsers?: boolean): Promise<{
        success: boolean;
        id?: string;
    }>;
    getAdminCompanies(): Promise<CompanyDirectoryItem[]>;
    getAdminCompanyUsers(companyId: string): Promise<{
        company: any;
        subscription: any;
        users: any[];
    }>;
    registerCompanyDirect(data: any): Promise<CompanyDirectoryItem>;
    updateAdminCompanyStatus(id: string, data: {
        isVerified?: boolean;
        status?: string;
    }): Promise<{
        success: boolean;
    }>;
    getCmsPages(locale?: string): Promise<CmsPageItem[]>;
    getCmsPageById(id: string): Promise<CmsPageItem>;
    getCmsPageBySlug(slug: string, locale?: string): Promise<CmsPageItem>;
    saveCmsPage(page: Partial<CmsPageItem>): Promise<CmsPageItem>;
    syncDefaultCmsPages(reset?: boolean): Promise<{
        removedDuplicates: number;
        upserted: number;
        total: number;
        pages: CmsPageItem[];
    }>;
    deleteCmsPage(id: string): Promise<{
        success: boolean;
    }>;
    getBlogPosts(params?: {
        categorySlug?: string;
        search?: string;
    }): Promise<BlogPostItem[]>;
    saveBlogPost(post: Partial<BlogPostItem>): Promise<BlogPostItem>;
    deleteBlogPost(id: string): Promise<{
        success: boolean;
    }>;
    getBlogCategories(): Promise<BlogCategoryItem[]>;
    saveBlogCategory(cat: Partial<BlogCategoryItem>): Promise<BlogCategoryItem>;
    getSeoConfigs(): Promise<SeoConfigItem[]>;
    saveSeoConfig(config: Partial<SeoConfigItem>): Promise<SeoConfigItem>;
    getFaqs(audience?: string): Promise<FaqItemData[]>;
    saveFaq(faq: Partial<FaqItemData>): Promise<FaqItemData>;
    deleteFaq(id: string): Promise<{
        success: boolean;
    }>;
    getGovtJobs(params?: {
        category?: string;
        state?: string;
        sector?: string;
        search?: string;
        status?: string;
    }): Promise<GovtJobItem[]>;
    getGovtJob(id: string): Promise<GovtJobItem>;
    saveGovtJob(job: Partial<GovtJobItem>): Promise<GovtJobItem>;
    deleteGovtJob(id: string): Promise<{
        success: boolean;
        message?: string;
    }>;
    seedGovtJobDefaults(): Promise<{
        success: boolean;
        message: string;
        count: number;
    }>;
    getGovtExamCalendar(params?: {
        status?: string;
    }): Promise<GovtExamCalendarItemType[]>;
    saveGovtExamCalendarItem(item: Partial<GovtExamCalendarItemType>): Promise<GovtExamCalendarItemType>;
    deleteGovtExamCalendarItem(id: string): Promise<{
        success: boolean;
        message?: string;
    }>;
    seedGovtExamCalendarDefaults(): Promise<{
        success: boolean;
        message: string;
        count: number;
    }>;
    getGovtCommissionPortals(params?: {
        status?: string;
    }): Promise<GovtCommissionPortalType[]>;
    saveGovtCommissionPortal(item: Partial<GovtCommissionPortalType>): Promise<GovtCommissionPortalType>;
    deleteGovtCommissionPortal(id: string): Promise<{
        success: boolean;
        message?: string;
    }>;
    seedGovtCommissionPortalDefaults(): Promise<{
        success: boolean;
        message: string;
        count: number;
    }>;
    getBroadcasts(): Promise<EmailBroadcastItem[]>;
    getBroadcastStats(): Promise<Record<string, number>>;
    getBroadcastRecipients(params: {
        segment?: string;
        months?: number;
        skill?: string;
        searchId?: string;
        searchName?: string;
        searchEmail?: string;
        page?: number;
        limit?: number;
    }): Promise<BroadcastRecipientResponse>;
    sendBroadcast(data: {
        campaignName: string;
        targetSegment: string;
        subject: string;
        htmlBody: string;
        recipientIds?: string[];
        recipientEmails?: string[];
    }): Promise<EmailBroadcastItem>;
    getPackages(planType?: 'PLAN' | 'ADDON'): Promise<SubscriptionPackageItem[]>;
    getAddonPacks(): Promise<SubscriptionPackageItem[]>;
    savePackage(pkg: Partial<SubscriptionPackageItem>): Promise<SubscriptionPackageItem>;
    deletePackage(id: string): Promise<{
        success: boolean;
    }>;
    getTaxonomies(type?: string): Promise<SystemTaxonomyItem[]>;
    saveTaxonomy(item: Partial<SystemTaxonomyItem>): Promise<SystemTaxonomyItem>;
    updateTaxonomy(id: string, item: Partial<SystemTaxonomyItem>): Promise<SystemTaxonomyItem>;
    deleteTaxonomy(id: string): Promise<{
        success: boolean;
    }>;
    getRestrictedDomains(): Promise<RestrictedDomainItem[]>;
    createRestrictedDomain(data: {
        domain: string;
        description?: string;
        isActive?: boolean;
    }): Promise<RestrictedDomainItem>;
    updateRestrictedDomain(id: string, data: Partial<RestrictedDomainItem>): Promise<RestrictedDomainItem>;
    deleteRestrictedDomain(id: string): Promise<{
        success: boolean;
    }>;
    seedDefaultRestrictedDomains(): Promise<any>;
    checkEmailDomain(emailOrDomain: string): Promise<{
        domain: string;
        restricted: boolean;
        alreadyRegistered?: boolean;
        companyName?: string;
        message?: string;
    }>;
    requestDemo(data: {
        name: string;
        email?: string;
        phone?: string;
        companyName?: string;
        hiresCount?: string;
        city?: string;
        source?: string;
    }): Promise<{
        success: boolean;
        message: string;
        demoRequest?: DemoRequestItem;
    }>;
    submitContactUs(data: {
        name: string;
        email: string;
        phone?: string;
        subject?: string;
        message: string;
    }): Promise<{
        success: boolean;
        message: string;
        inquiryId?: string;
    }>;
    requestPasswordResetOtp(emailOrPhone: string): Promise<{
        success: boolean;
        message: string;
        expiresInSeconds?: number;
    }>;
    resetPassword(data: {
        email: string;
        otp: string;
        newPassword: string;
    }): Promise<{
        success: boolean;
        message: string;
        user?: any;
        accessToken?: string;
    }>;
    getAtsApplications(params?: {
        jobId?: string;
        tenantId?: string;
        candidateId?: string;
        userId?: string;
    } | string): Promise<AtsApplicationItem[]>;
    updateAtsStage(id: string, stage: string, rating?: number): Promise<AtsApplicationItem>;
    getLoginActivities(params?: {
        page?: number;
        limit?: number;
        status?: string;
        role?: string;
        method?: string;
        search?: string;
        startDate?: string;
        endDate?: string;
    }): Promise<PaginatedLoginActivities>;
    getLoginActivityStats(): Promise<LoginActivityStats>;
    seedDemoLoginActivities(): Promise<{
        message: string;
        count: number;
    }>;
    clearLoginActivities(olderThanDays?: number): Promise<{
        message: string;
    }>;
    getDemoRequests(params?: {
        page?: number;
        limit?: number;
        status?: string;
        source?: string;
        search?: string;
    }): Promise<PaginatedDemoRequests>;
    getDemoRequestStats(): Promise<DemoRequestStats>;
    updateDemoRequestStatus(id: string, data: {
        status: DemoRequestStatus;
        notes?: string;
    }): Promise<DemoRequestItem>;
    deleteDemoRequest(id: string): Promise<{
        success: boolean;
        message: string;
    }>;
    seedDemoRequests(): Promise<{
        message: string;
        count: number;
    }>;
}
