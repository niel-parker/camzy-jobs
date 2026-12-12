export type UserRole = 'SUPER_ADMIN' | 'COMPANY_ADMIN' | 'RECRUITER' | 'CONSULTANCY_ADMIN' | 'AGENCY_AGENT' | 'CANDIDATE';
export interface User {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    phoneNumber?: string;
    isEmailVerified?: boolean;
    isPhoneVerified?: boolean;
    lastLoginAt?: string;
    createdAt?: string;
    tenantId?: string;
    tenantName?: string;
    tenantType?: 'COMPANY' | 'CONSULTANCY';
    candidateId?: string;
    avatarUrl?: string;
}
export interface AuthResponse {
    accessToken: string;
    user: User;
    isNewAccount?: boolean;
    message?: string;
}
export interface CandidateProfile {
    id: string;
    userId: string;
    headline: string;
    summary: string;
    currentTitle: string;
    experienceYears: number;
    currentSalary?: number;
    expectedSalary?: number;
    noticePeriod?: string;
    preferredLocations?: string[];
    resumeUrl?: string;
    resumes?: Array<{
        id: string;
        title: string;
        resumeUrl: string;
        isDefault?: boolean;
        uploadedAt?: string;
    }>;
    skills: string[];
    user?: {
        email: string;
        firstName: string;
        lastName: string;
        phoneNumber?: string;
        avatarUrl?: string;
        isEmailVerified?: boolean;
        isPhoneVerified?: boolean;
        lastLoginAt?: string;
        createdAt?: string;
    };
    experience?: Array<any>;
    education?: Array<any>;
    certifications?: Array<any>;
    projects?: Array<any>;
    languages?: Array<any>;
    socialLinks?: Record<string, string>;
    visibility?: 'PUBLIC' | 'ANONYMOUS' | 'PRIVATE';
}
export interface UploadResumeResponse {
    success: boolean;
    filename: string;
    originalName: string;
    originalSize?: number;
    size: number;
    savedBytes?: number;
    compressionPercent?: number;
    compressed?: boolean;
    compressionMethod?: string;
    mimeType: string;
    url: string;
    fullUrl: string;
}
export interface ThemeConfig {
    id: string;
    name: string;
    mode: 'light' | 'dark' | 'system';
    primaryColor: string;
    primaryHover: string;
    secondaryColor: string;
    accentColor: string;
    backgroundColor: string;
    surfaceColor: string;
    textColor: string;
    borderRadius: string;
    fontFamily: 'Inter' | 'Plus Jakarta Sans' | 'Outfit' | 'Roboto' | 'Poppins';
    headerStyle: 'solid' | 'glassmorphism' | 'gradient';
    isDefault: boolean;
    customCssVars?: Record<string, string>;
    updatedAt: string;
}
export interface ThemePreset {
    id: string;
    name: string;
    description: string;
    config: Omit<ThemeConfig, 'id' | 'updatedAt'>;
}
export interface AppConfig {
    id: string;
    siteName: string;
    siteTagline: string;
    siteDescription: string;
    supportEmail: string;
    notificationEmail?: string;
    defaultCurrency: 'USD' | 'EUR' | 'GBP' | 'INR';
    enableConsultancies: boolean;
    enableFreeJobPosting: boolean;
    enableResumeDownloads: boolean;
    requireEmailVerification: boolean;
    requireCompanyTaxVerification: boolean;
    employerOtpEmailEnabled?: boolean;
    employerOtpSmsEnabled?: boolean;
    maintenanceMode: boolean;
    defaultPlanId: string;
    updatedAt: string;
}
export interface ScreeningQuestion {
    id: string;
    questionText: string;
    questionType: 'TEXT' | 'YES_NO' | 'CHOICE';
    options?: string[];
    isRequired?: boolean;
}
export interface ScreeningAnswer {
    questionId: string;
    questionText: string;
    answer: string;
}
export interface LocationItem {
    id: string;
    country: string;
    countryCode?: string;
    state?: string;
    city: string;
    isPopular?: boolean;
    isActive?: boolean;
    createdAt?: string;
    updatedAt?: string;
}
export interface SkillKeywordItem {
    id: string;
    name: string;
    category: string;
    keywords: string[];
    isActive?: boolean;
    createdAt?: string;
    updatedAt?: string;
}
export interface SkillSuggestionResponse {
    query: string;
    suggestions: string[];
    clusters: Array<{
        name: string;
        category: string;
        matchingKeywords: string[];
        allKeywords: string[];
    }>;
}
export interface ExperienceRangeItem {
    id: string;
    label: string;
    minYears: number;
    maxYears: number;
    sortOrder: number;
    isActive?: boolean;
    createdAt?: string;
    updatedAt?: string;
}
export interface JobListing {
    id: string;
    tenantId?: string;
    title: string;
    companyName: string;
    companyLogoUrl?: string;
    isConsultancy: boolean;
    consultancyName?: string;
    clientCompanyName?: string;
    location: string;
    locationCountry?: string;
    locationState?: string;
    locationCity?: string;
    isRemote: boolean;
    employmentType: 'Full-time' | 'Part-time' | 'Contract' | 'Remote' | 'Internship';
    salaryMin?: number;
    salaryMax?: number;
    currency: string;
    isSalaryVisible: boolean;
    category: string;
    experienceLevel: 'Entry' | 'Mid' | 'Senior' | 'Lead' | 'Executive';
    minExperience?: number;
    maxExperience?: number;
    description: string;
    isFeatured: boolean;
    applyType?: 'INTERNAL' | 'EXTERNAL';
    applyUrl?: string;
    skills?: string[];
    benefits?: string[];
    genderPreference?: 'ANY' | 'MALE' | 'FEMALE';
    screeningQuestions?: ScreeningQuestion[];
    status?: string;
    expiresAt?: string;
    isExpired?: boolean;
    createdAt: string;
}
export interface QuotaProgress {
    used: number;
    limit: number;
    remaining: number;
    percentUsed: number;
}
export interface TenantSubscriptionOverview {
    id: string;
    tenantId: string;
    tenantName: string;
    status: string;
    currentPeriodStart: string;
    currentPeriodEnd: string;
    unlockedCandidates?: Array<{
        candidateId: string;
        unlockedAt: string;
        expiresAt: string;
    }>;
    plan: {
        id: string;
        name: string;
        code: string;
        priceMonthly: number;
        priceYearly: number;
        maxActiveJobs: number;
        maxResumeDownloads: number;
        maxTeamSeats: number;
        maxCandidateInvites?: number;
        maxFeaturedJobs?: number;
    };
    quotas: {
        activeJobs: QuotaProgress;
        resumeDownloads: QuotaProgress;
        teamSeats: QuotaProgress;
        candidateInvites?: QuotaProgress;
        featuredJobs?: QuotaProgress & {
            activeConcurrentCount?: number;
            maxConcurrentAllowed?: number;
        };
    };
}
export interface BillingTransaction {
    id: string;
    invoiceNumber: string;
    tenantId?: string;
    tenantName: string;
    description: string;
    amount: number;
    currency: string;
    type: 'SUBSCRIPTION' | 'QUOTA_TOPUP' | 'SEAT_ADDON';
    status: 'PAID' | 'PENDING' | 'FAILED' | 'REFUNDED';
    paymentMethod: string;
    planCode?: string;
    quotaDetails?: {
        activeJobs?: number;
        resumeDownloads?: number;
        teamSeats?: number;
        candidateInvites?: number;
        featuredJobs?: number;
    };
    periodStart?: string;
    periodEnd?: string;
    createdAt: string;
}
export interface DashboardMetrics {
    totalJobs: number;
    totalCompanies: number;
    totalConsultancies: number;
    totalCandidates: number;
    totalApplications: number;
    activeSubscriptions: number;
    totalResumeDownloads?: number;
    totalTeamSeats?: number;
    totalRevenue?: number;
    monthlyRevenue: number;
}
export interface SystemTaxonomyItem {
    id: string;
    type: string;
    name: string;
    code?: string;
    slug?: string;
    description?: string;
    orderIndex: number;
    isActive: boolean;
    metaData?: Record<string, any>;
    createdAt?: string;
    updatedAt?: string;
}
export interface CmsPageItem {
    id: string;
    title: string;
    slug: string;
    locale: string;
    language?: string;
    contentHtml?: string;
    content?: string;
    isPublished: boolean;
    seoTitle?: string;
    seoDescription?: string;
    metaTitle?: string;
    metaDescription?: string;
    structuredData?: Record<string, any> | null;
    createdAt?: string;
    updatedAt?: string;
}
export interface BlogPostItem {
    id: string;
    title: string;
    slug: string;
    category: string;
    categorySlug?: string;
    authorName?: string;
    summary?: string;
    content?: string;
    coverImageUrl?: string;
    tags?: string[];
    isPublished: boolean;
    publishedAt?: string;
    createdAt?: string;
}
export interface BlogCategoryItem {
    id: string;
    name: string;
    slug: string;
    description?: string;
    isActive: boolean;
}
export interface SeoConfigItem {
    id: string;
    pageKey: string;
    pageName: string;
    metaTitle?: string;
    metaDescription?: string;
    metaKeywords?: string;
    canonicalUrl?: string;
    ogImageUrl?: string;
}
export interface FaqItemData {
    id: string;
    question: string;
    answer: string;
    category: string;
    targetAudience: string;
    orderIndex: number;
    isActive: boolean;
}
export type GovtJobCategoryType = 'CENTRAL' | 'STATE';
export interface GovtJobItem {
    id: string;
    category: GovtJobCategoryType;
    state?: string;
    sector: string;
    titleEn: string;
    titleHi: string;
    departmentEn: string;
    departmentHi: string;
    totalVacancies: string;
    qualificationEn?: string;
    qualificationHi?: string;
    ageLimit?: string;
    salaryScale?: string;
    startDate?: string;
    lastDate: string;
    applyUrl: string;
    notificationUrl?: string;
    officialWebsiteUrl?: string;
    descriptionEn?: string;
    descriptionHi?: string;
    isActive: boolean;
    isFeatured: boolean;
    orderIndex: number;
    createdAt?: string;
    updatedAt?: string;
}
export interface GovtExamCalendarItemType {
    id: string;
    day: string;
    month: string;
    year?: string;
    titleEn: string;
    titleHi?: string;
    board: string;
    stage: string;
    link: string;
    orderIndex: number;
    isActive: boolean;
    createdAt?: string;
    updatedAt?: string;
}
export interface GovtCommissionPortalType {
    id: string;
    name: string;
    nameHi?: string;
    url: string;
    desc: string;
    descHi?: string;
    badgeText: string;
    orderIndex: number;
    isActive: boolean;
    createdAt?: string;
    updatedAt?: string;
}
export interface BroadcastRecipient {
    id: string;
    realId: string;
    name: string;
    email: string;
    role: string;
    status: string;
    skills?: string[];
    companyName?: string;
    planName?: string;
    inactiveMonths?: number;
    lastActive?: string;
    createdAt: string;
}
export interface BroadcastRecipientResponse {
    recipients: BroadcastRecipient[];
    total: number;
    page: number;
    limit: number;
}
export interface EmailBroadcastItem {
    id: string;
    campaignName: string;
    targetSegment: string;
    subject: string;
    htmlBody: string;
    recipientCount: number;
    status: string;
    sentAt?: string;
    createdAt?: string;
}
export interface SubscriptionPackageItem {
    id: string;
    name: string;
    code: string;
    planType?: 'PLAN' | 'ADDON';
    priceMonthly: number;
    priceYearly: number;
    maxActiveJobs: number;
    maxResumeDownloads: number;
    maxTeamSeats: number;
    maxCandidateInvites?: number;
    maxFeaturedJobs?: number;
    features: string[];
    isActive?: boolean;
}
export interface AdminUserProfile {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    name: string;
    role: string;
    status: string;
    tenantId?: string;
    companyName?: string;
    candidateId?: string;
    headline?: string;
    currentTitle?: string;
    summary?: string;
    experienceYears?: number;
    currentSalary?: number;
    expectedSalary?: number;
    noticePeriod?: string;
    preferredLocations?: string[];
    skills?: string[];
    resumeUrl?: string;
    resumes?: any[];
    hasResume?: boolean;
    visibility?: 'PUBLIC' | 'ANONYMOUS' | 'PRIVATE';
    socialLinks?: {
        linkedin?: string;
        github?: string;
        website?: string;
    };
    experience?: any[];
    education?: any[];
    certifications?: any[];
    projects?: any[];
    languages?: any[];
    experienceCount?: number;
    educationCount?: number;
    phone?: string;
    avatarUrl?: string;
    isEmailVerified?: boolean;
    isPhoneVerified?: boolean;
    lastLoginAt?: string;
    createdAt: string;
}
export interface CrossCompanyJobItem {
    id: string;
    title: string;
    description?: string;
    companyName: string;
    tenantId: string;
    category: string;
    employmentType?: string;
    experienceLevel?: string;
    locationCity?: string;
    locationState?: string;
    locationCountry?: string;
    location: string;
    status: string;
    isFeatured: boolean;
    isRemote: boolean;
    minExperience?: number;
    maxExperience?: number;
    salaryMin?: number;
    salaryMax?: number;
    skills: string[];
    applicationCount: number;
    expiresAt?: string;
    createdAt: string;
}
export interface CompanyDirectoryItem {
    id: string;
    name: string;
    slug: string;
    type: string;
    industry?: string;
    website?: string;
    description?: string;
    logoUrl?: string;
    gstNumber?: string;
    cin?: string;
    taxId?: string;
    gstCertificateUrl?: string;
    status: string;
    isVerified: boolean;
    planId?: string;
    planName: string;
    planCode: string;
    subscriptionStatus?: string;
    currentPeriodStart?: string;
    currentPeriodEnd?: string;
    daysRemaining?: number;
    maxJobs: number;
    maxActiveJobs?: number;
    activeJobs: number;
    activeJobsCount?: number;
    resumeDownloadsUsed: number;
    resumeDownloadsLimit: number;
    maxResumeDownloads?: number;
    candidateInvitesUsed?: number;
    candidateInvitesLimit?: number;
    maxCandidateInvites?: number;
    featuredJobsUsed?: number;
    featuredJobsLimit?: number;
    maxFeaturedJobs?: number;
    maxTeamSeats?: number;
    usersCount?: number;
    createdAt: string;
}
export interface RestrictedDomainItem {
    id: string;
    domain: string;
    description: string;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
}
export interface AtsApplicationItem {
    id: string;
    jobId: string;
    jobTitle: string;
    companyName?: string;
    companyLogo?: string;
    tenantId?: string;
    location?: string;
    employmentType?: string;
    category?: string;
    candidateId: string;
    candidateName: string;
    candidateEmail?: string;
    candidatePhone?: string;
    candidateHeadline: string;
    coverLetter?: string;
    resumeUrlSnapshot: string;
    stage: string;
    rating: number;
    createdAt: string;
}
export interface LoginActivityItem {
    id: string;
    userId?: string | null;
    email: string;
    userName?: string | null;
    role?: string | null;
    ipAddress: string;
    userAgent?: string | null;
    deviceType: string;
    browser?: string | null;
    os?: string | null;
    status: 'SUCCESS' | 'FAILED';
    failureReason?: string | null;
    loginMethod: 'PASSWORD' | 'OTP' | 'GOOGLE' | 'MAGIC_LINK' | string;
    location?: string | null;
    createdAt: string;
}
export interface LoginActivityStats {
    totalAllTime: number;
    total24h: number;
    success24h: number;
    failed24h: number;
    uniqueUsers24h: number;
    uniqueUsersAllTime: number;
    successRate: number;
    recentFailures: LoginActivityItem[];
    deviceBreakdown: {
        desktop: number;
        mobile: number;
        tablet: number;
    };
}
export interface PaginatedLoginActivities {
    items: LoginActivityItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
export type DemoRequestStatus = 'PENDING' | 'CONTACTED' | 'SCHEDULED' | 'COMPLETED' | 'DISQUALIFIED';
export interface DemoRequestItem {
    id: string;
    name: string;
    email: string;
    phone?: string | null;
    companyName: string;
    hiresCount?: string | null;
    city?: string | null;
    source: string;
    status: DemoRequestStatus;
    notes?: string | null;
    createdAt: string;
    updatedAt: string;
}
export interface DemoRequestStats {
    total: number;
    pending: number;
    contacted: number;
    scheduled: number;
    completed: number;
    disqualified: number;
    demoRequests?: number;
    talkToUs?: number;
    contactUs?: number;
}
export interface PaginatedDemoRequests {
    data: DemoRequestItem[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}
