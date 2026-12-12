import {
  AdminUserProfile,
  AppConfig,
  AuthResponse,
  BlogCategoryItem,
  BlogPostItem,
  BroadcastRecipient,
  BroadcastRecipientResponse,
  CmsPageItem,
  CompanyDirectoryItem,
  CrossCompanyJobItem,
  DashboardMetrics,
  EmailBroadcastItem,
  ExperienceRangeItem,
  FaqItemData,
  GovtJobItem,
  GovtExamCalendarItemType,
  GovtCommissionPortalType,
  JobListing,
  LocationItem,
  SeoConfigItem,
  SkillKeywordItem,
  SkillSuggestionResponse,
  SubscriptionPackageItem,
  SystemTaxonomyItem,
  ThemeConfig,
  UploadResumeResponse,
  User,
  RestrictedDomainItem,
  AtsApplicationItem,
  LoginActivityItem,
  LoginActivityStats,
  PaginatedLoginActivities,
  DemoRequestItem,
  DemoRequestStats,
  DemoRequestStatus,
  PaginatedDemoRequests,
} from './types';

declare const process: any;

export class JobPortalSdk {
  private baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl?: string) {
    let resolved = baseUrl;
    if (!resolved && typeof window !== 'undefined') {
      if (window.location.hostname === 'jobs.camzytech.com' || window.location.hostname.endsWith('.camzytech.com')) {
        resolved = 'https://api.jobs.camzytech.com/api/v1';
      }
    }
    if (!resolved && typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL) {
      resolved = process.env.NEXT_PUBLIC_API_URL;
    }
    // Safety check in browser: If resolved contains localhost:4000 but we are on a remote domain
    if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      if (!resolved || resolved.includes('localhost:4000')) {
        resolved = 'https://api.jobs.camzytech.com/api/v1';
      }
    }
    this.baseUrl = resolved || 'http://localhost:4000/api/v1';
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('jp_access_token');
    }
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  public setToken(token: string | null) {
    this.token = token;
    if (typeof window !== 'undefined') {
      if (token) {
        localStorage.setItem('jp_access_token', token);
      } else {
        localStorage.removeItem('jp_access_token');
      }
    }
  }

  public getToken(): string | null {
    return this.token;
  }

  public async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...options,
      headers,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ message: 'API Request failed' }));
      throw new Error(errorData.message || `Error ${response.status}: ${response.statusText}`);
    }

    return response.json() as Promise<T>;
  }

  // Auth Methods
  async login(email: string, password_hash: string): Promise<AuthResponse> {
    const data = await this.request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password: password_hash }),
    });
    this.setToken(data.accessToken);
    return data;
  }

  async employerLogin(
    email: string,
    password: string,
  ): Promise<{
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
  }> {
    return this.request('/auth/employer/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async sendEmployerTwoFactorOtp(
    challengeToken: string,
    channel: 'EMAIL' | 'SMS',
  ): Promise<{
    success: boolean;
    channel: 'EMAIL' | 'SMS';
    message: string;
    maskedDestination?: string;
    emailDispatched?: boolean;
    smsDispatched?: boolean;
    expiresInSeconds: number;
  }> {
    return this.request('/auth/employer/send-2fa', {
      method: 'POST',
      body: JSON.stringify({ challengeToken, channel }),
    });
  }

  async verifyEmployerTwoFactor(challengeToken: string, otp: string): Promise<AuthResponse> {
    const data = await this.request<AuthResponse>('/auth/employer/verify-2fa', {
      method: 'POST',
      body: JSON.stringify({ challengeToken, otp }),
    });
    this.setToken(data.accessToken);
    return data;
  }

  async resendEmployerTwoFactorOtp(
    challengeToken: string,
    channel?: 'EMAIL' | 'SMS',
  ): Promise<{
    success: boolean;
    channel?: 'EMAIL' | 'SMS';
    message: string;
    maskedDestination?: string;
    emailDispatched?: boolean;
    smsDispatched?: boolean;
    expiresInSeconds: number;
  }> {
    return this.request('/auth/employer/resend-2fa', {
      method: 'POST',
      body: JSON.stringify({ challengeToken, channel }),
    });
  }

  async requestOtp(identifier: string): Promise<{ success: boolean; message: string; expiresInSeconds: number; isEmail: boolean; smsDispatched?: boolean }> {
    return this.request('/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ identifier }),
    });
  }

  async verifyOtp(identifier: string, otp: string, userId?: string): Promise<AuthResponse> {
    const data = await this.request<AuthResponse>('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ identifier, otp, userId }),
    });
    this.setToken(data.accessToken);
    return data;
  }

  async shareJob(shareData: { toEmail: string; senderName?: string; jobTitle: string; companyName?: string; jobUrl: string; personalNote?: string }): Promise<{ success: boolean; message: string }> {
    return this.request('/auth/share-job', {
      method: 'POST',
      body: JSON.stringify(shareData),
    });
  }

  async getCurrentUser(): Promise<User> {
    return this.request<User>('/auth/me');
  }

  // Candidate Profile Methods
  async getCandidateProfile(id: string): Promise<any> {
    return this.request(`/candidates/${id}`);
  }

  async updateCandidateProfile(id: string, profileData: any): Promise<any> {
    return this.request(`/candidates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
  }

  async uploadResume(file: any): Promise<UploadResumeResponse> {
    const formData = new FormData();
    formData.append('file', file);
    const headers: Record<string, string> = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    const res = await fetch(`${this.baseUrl}/candidates/upload-resume`, {
      method: 'POST',
      headers,
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to upload resume file.');
    }
    return res.json();
  }

  async uploadAvatar(file: any): Promise<{ success: boolean; filename: string; originalName: string; size: number; mimeType: string; url: string; fullUrl: string }> {
    const formData = new FormData();
    formData.append('file', file);
    const headers: Record<string, string> = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    const res = await fetch(`${this.baseUrl}/candidates/upload-avatar`, {
      method: 'POST',
      headers,
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to upload avatar picture.');
    }
    return res.json();
  }

  async uploadCompanyLogo(tenantId: string, file: any): Promise<{ success: boolean; filename: string; originalName: string; size: number; mimeType: string; url: string; fullUrl: string }> {
    const formData = new FormData();
    formData.append('file', file);
    const headers: Record<string, string> = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    const res = await fetch(`${this.baseUrl}/tenants/${tenantId}/upload-logo`, {
      method: 'POST',
      headers,
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to upload company logo.');
    }
    return res.json();
  }

  async uploadCompanyGstCertificate(tenantId: string, file: any): Promise<{ success: boolean; filename: string; originalName: string; size: number; mimeType: string; url: string; fullUrl: string }> {
    const formData = new FormData();
    formData.append('file', file);
    const headers: Record<string, string> = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    const res = await fetch(`${this.baseUrl}/tenants/${tenantId}/upload-gst`, {
      method: 'POST',
      headers,
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to upload GST certificate.');
    }
    return res.json();
  }

  async searchCandidates(params?: {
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
  }): Promise<{ candidates: any[]; total: number; page: number; limit: number; totalPages: number } | any[]> {
    const searchParams = new URLSearchParams();
    if (params?.skill) searchParams.append('skill', params.skill);
    if (params?.query) searchParams.append('query', params.query);
    if (params?.excludeKeywords) searchParams.append('excludeKeywords', params.excludeKeywords);
    if (params?.searchIn) searchParams.append('searchIn', params.searchIn);
    if (params?.noticePeriod) searchParams.append('noticePeriod', params.noticePeriod);
    if (params?.city) searchParams.append('city', params.city);
    if (params?.location) searchParams.append('location', params.location);
    if (params?.minExp !== undefined) searchParams.append('minExp', params.minExp.toString());
    if (params?.maxExp !== undefined) searchParams.append('maxExp', params.maxExp.toString());
    if (params?.minSalary !== undefined) searchParams.append('minSalary', params.minSalary.toString());
    if (params?.maxSalary !== undefined) searchParams.append('maxSalary', params.maxSalary.toString());
    if (params?.company) searchParams.append('company', params.company);
    if (params?.designation) searchParams.append('designation', params.designation);
    if (params?.activeIn) searchParams.append('activeIn', params.activeIn);
    if (params?.page !== undefined) searchParams.append('page', params.page.toString());
    if (params?.limit !== undefined) searchParams.append('limit', params.limit.toString());
    if (params?.sortBy) searchParams.append('sortBy', params.sortBy);
    const queryString = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request<any>(`/candidates${queryString}`);
  }

  async toggleSaveJob(candidateId: string, jobId: string): Promise<{ saved: boolean; savedJobIds: string[] }> {
    return this.request(`/candidates/${candidateId}/saved-jobs/${jobId}`, {
      method: 'POST',
    });
  }

  async getSavedJobs(candidateId: string): Promise<any[]> {
    return this.request<any[]>(`/candidates/${candidateId}/saved-jobs`);
  }

  async inviteCandidate(data: {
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
    inviteQuota?: { used: number; limit: number; remaining: number };
  }> {
    return this.request('/candidates/invite', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Theme Management Methods (Super Admin & Public Theme sync)
  async getActiveTheme(): Promise<ThemeConfig> {
    return this.request<ThemeConfig>('/theme/active');
  }

  async updateActiveTheme(themeData: Partial<ThemeConfig>): Promise<ThemeConfig> {
    return this.request<ThemeConfig>('/theme/active', {
      method: 'PUT',
      body: JSON.stringify(themeData),
    });
  }

  async resetThemeToPreset(presetId: string): Promise<ThemeConfig> {
    return this.request<ThemeConfig>(`/theme/reset/${presetId}`, {
      method: 'POST',
    });
  }

  // Platform App Config Methods (Super Admin Platform Settings)
  async getAppConfig(): Promise<AppConfig> {
    return this.request<AppConfig>('/admin/app-config');
  }

  async updateAppConfig(config: Partial<AppConfig>): Promise<AppConfig> {
    return this.request<AppConfig>('/admin/app-config', {
      method: 'PUT',
      body: JSON.stringify(config),
    });
  }

  async getJobs(params?: {
    category?: string;
    query?: string;
    tenantId?: string;
    location?: string;
    experienceLevel?: string;
    minExp?: number;
    maxExp?: number;
    skills?: string;
  }): Promise<JobListing[]> {
    const searchParams = new URLSearchParams();
    if (params?.category) searchParams.append('category', params.category);
    if (params?.query) searchParams.append('query', params.query);
    if (params?.tenantId) searchParams.append('tenantId', params.tenantId);
    if (params?.location) searchParams.append('location', params.location);
    if (params?.experienceLevel) searchParams.append('experienceLevel', params.experienceLevel);
    if (params?.minExp !== undefined) searchParams.append('minExp', params.minExp.toString());
    if (params?.maxExp !== undefined) searchParams.append('maxExp', params.maxExp.toString());
    if (params?.skills) searchParams.append('skills', params.skills);
    const queryString = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request<JobListing[]>(`/jobs${queryString}`);
  }

  async getJobListings(params?: {
    category?: string;
    query?: string;
    tenantId?: string;
    location?: string;
    experienceLevel?: string;
    minExp?: number;
    maxExp?: number;
    skills?: string;
  }): Promise<JobListing[]> {
    return this.getJobs(params);
  }

  async getJobById(id: string): Promise<JobListing> {
    return this.request<JobListing>(`/jobs/${id}`);
  }

  async createJob(jobData: Partial<JobListing>): Promise<JobListing> {
    return this.request<JobListing>('/jobs', {
      method: 'POST',
      body: JSON.stringify(jobData),
    });
  }

  async repostJob(id: string, jobData: Partial<JobListing>): Promise<JobListing> {
    return this.request<JobListing>(`/jobs/${id}/repost`, {
      method: 'POST',
      body: JSON.stringify(jobData),
    });
  }

  async updateJob(id: string, jobData: Partial<JobListing>): Promise<JobListing> {
    return this.request<JobListing>(`/jobs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(jobData),
    });
  }

  async deleteJob(id: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/jobs/${id}`, {
      method: 'DELETE',
    });
  }

  async featureJob(id: string): Promise<JobListing> {
    return this.request<JobListing>(`/jobs/${id}/feature`, {
      method: 'POST',
    });
  }

  async unfeatureJob(id: string): Promise<JobListing> {
    return this.request<JobListing>(`/jobs/${id}/unfeature`, {
      method: 'POST',
    });
  }

  // Admin Dashboard Metrics
  async getDashboardMetrics(): Promise<DashboardMetrics> {
    return this.request<DashboardMetrics>('/admin/metrics');
  }

  // Subscriptions, Quota Consumption & Billing Transactions
  async getCurrentSubscription(tenantId?: string): Promise<any> {
    const q = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
    return this.request(`/subscriptions/current${q}`);
  }

  async getBillingTransactions(tenantId?: string): Promise<any[]> {
    const q = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
    return this.request(`/subscriptions/transactions${q}`);
  }

  async upgradeSubscriptionPlan(planCode: string, billingCycle: 'monthly' | 'yearly' = 'monthly', tenantId?: string, paymentMethod?: string): Promise<any> {
    return this.request('/subscriptions/upgrade', {
      method: 'POST',
      body: JSON.stringify({ planCode, billingCycle, tenantId, paymentMethod }),
    });
  }

  async purchaseQuotaTopup(topupType: string, tenantId?: string, paymentMethod?: string): Promise<any> {
    return this.request('/subscriptions/topup', {
      method: 'POST',
      body: JSON.stringify({ topupType, tenantId, paymentMethod }),
    });
  }

  async trackResumeDownload(
    candidateId?: string,
    tenantId?: string,
    actionType?: string,
    userId?: string,
  ): Promise<any> {
    return this.request('/subscriptions/consume-download', {
      method: 'POST',
      body: JSON.stringify({ candidateId, tenantId, actionType, userId }),
    });
  }

  // --- Razorpay Payment Gateway Integration ---
  async createRazorpayOrder(payload: {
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
  }> {
    return this.request('/subscriptions/razorpay/create-order', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async verifyRazorpayPayment(payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
    tenantId?: string;
    planCodeOrId?: string;
    billingCycle?: 'monthly' | 'yearly';
    topupType?: string;
  }): Promise<any> {
    return this.request('/subscriptions/razorpay/verify-payment', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getAdminTransactions(): Promise<any[]> {
    return this.request('/admin/transactions');
  }

  // Master Locations (Cities, States, Countries)
  async getLocations(params?: { q?: string; popular?: boolean; includeInactive?: boolean }): Promise<LocationItem[]> {
    const searchParams = new URLSearchParams();
    if (params?.q) searchParams.append('q', params.q);
    if (params?.popular !== undefined) searchParams.append('popular', String(params.popular));
    if (params?.includeInactive) searchParams.append('includeInactive', 'true');
    const qs = searchParams.toString() ? `?${searchParams.toString()}` : '';
    return this.request<LocationItem[]>(`/admin/locations${qs}`);
  }

  async createLocation(location: Partial<LocationItem>): Promise<LocationItem> {
    return this.request<LocationItem>('/admin/locations', {
      method: 'POST',
      body: JSON.stringify(location),
    });
  }

  async updateLocation(id: string, location: Partial<LocationItem>): Promise<LocationItem> {
    return this.request<LocationItem>(`/admin/locations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(location),
    });
  }

  async deleteLocation(id: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/admin/locations/${id}`, {
      method: 'DELETE',
    });
  }

  // Skills & Workday-style Taxonomy
  async getSkills(): Promise<SkillKeywordItem[]> {
    return this.request<SkillKeywordItem[]>('/admin/skills');
  }

  async suggestSkills(query: string): Promise<SkillSuggestionResponse> {
    const q = encodeURIComponent(query || '');
    return this.request<SkillSuggestionResponse>(`/admin/skills/suggest?q=${q}`);
  }

  async createSkill(skill: { name: string; category?: string; keywords: string[] }): Promise<SkillKeywordItem> {
    return this.request<SkillKeywordItem>('/admin/skills', {
      method: 'POST',
      body: JSON.stringify(skill),
    });
  }

  async updateSkill(id: string, skill: Partial<SkillKeywordItem>): Promise<SkillKeywordItem> {
    return this.request<SkillKeywordItem>(`/admin/skills/${id}`, {
      method: 'PUT',
      body: JSON.stringify(skill),
    });
  }

  async deleteSkill(id: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/admin/skills/${id}`, {
      method: 'DELETE',
    });
  }

  // Experience Ranges
  async getExperienceRanges(): Promise<ExperienceRangeItem[]> {
    return this.request<ExperienceRangeItem[]>('/admin/experience-ranges');
  }

  async createExperienceRange(range: Partial<ExperienceRangeItem>): Promise<ExperienceRangeItem> {
    return this.request<ExperienceRangeItem>('/admin/experience-ranges', {
      method: 'POST',
      body: JSON.stringify(range),
    });
  }

  async updateExperienceRange(id: string, range: Partial<ExperienceRangeItem>): Promise<ExperienceRangeItem> {
    return this.request<ExperienceRangeItem>(`/admin/experience-ranges/${id}`, {
      method: 'PUT',
      body: JSON.stringify(range),
    });
  }

  async deleteExperienceRange(id: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/admin/experience-ranges/${id}`, {
      method: 'DELETE',
    });
  }

  // --- Super Admin User Profiles ---
  async getAdminProfiles(role?: string, search?: string): Promise<AdminUserProfile[]> {
    const params = new URLSearchParams();
    if (role) params.append('role', role);
    if (search) params.append('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return this.request<AdminUserProfile[]>(`/admin/users/profiles${qs}`);
  }

  async createAdminUser(data: any): Promise<User> {
    return this.request<User>('/admin/users/create', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateAdminUserStatus(id: string, status: string): Promise<User> {
    return this.request<User>(`/admin/users/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  }

  async updateAdminUserProfile(id: string, data: any): Promise<User> {
    return this.request<User>(`/admin/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async resetAdminUserPassword(id: string, password: string): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>(`/admin/users/${id}/reset-password`, {
      method: 'PUT',
      body: JSON.stringify({ password }),
    });
  }

  async deleteAdminUser(id: string): Promise<{ success: boolean; id?: string }> {
    return this.request<{ success: boolean; id?: string }>(`/admin/users/${id}`, {
      method: 'DELETE',
    });
  }

  // --- Super Admin Cross-Company Jobs ---
  async getAdminJobs(params?: { tenantId?: string; search?: string }): Promise<CrossCompanyJobItem[]> {
    const sp = new URLSearchParams();
    if (params?.tenantId) sp.append('tenantId', params.tenantId);
    if (params?.search) sp.append('search', params.search);
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return this.request<CrossCompanyJobItem[]>(`/admin/jobs/all${qs}`);
  }

  async postJobAsCompany(jobData: any): Promise<JobListing> {
    return this.request<JobListing>('/admin/jobs/post-as-company', {
      method: 'POST',
      body: JSON.stringify(jobData),
    });
  }

  async updateAdminJobStatus(id: string, status?: string, isFeatured?: boolean, expiresAt?: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/admin/jobs/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, isFeatured, expiresAt }),
    });
  }

  async updateAdminJobExpiry(id: string, expiresAt: string): Promise<any> {
    return this.request(`/admin/jobs/${id}/expiry`, {
      method: 'PUT',
      body: JSON.stringify({ expiresAt }),
    });
  }

  async bulkRenewAdminJobs(days: number = 30, jobIds?: string[]): Promise<{ success: boolean; affected: number; newExpiresAt: string; message: string }> {
    return this.request<{ success: boolean; affected: number; newExpiresAt: string; message: string }>('/admin/jobs/bulk-renew', {
      method: 'POST',
      body: JSON.stringify({ days, jobIds }),
    });
  }

  async updateAdminJob(id: string, jobData: any): Promise<any> {
    return this.request(`/admin/jobs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(jobData),
    });
  }

  async deleteAdminJob(id: string): Promise<{ success: boolean; id?: string }> {
    return this.request<{ success: boolean; id?: string }>(`/admin/jobs/${id}`, {
      method: 'DELETE',
    });
  }

  // --- Super Admin Companies / Tenants ---
  async updateAdminTenant(id: string, data: any): Promise<any> {
    return this.request(`/admin/tenants/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteAdminTenant(id: string, deleteUsers = false): Promise<{ success: boolean; id?: string }> {
    return this.request<{ success: boolean; id?: string }>(
      `/admin/tenants/${id}${deleteUsers ? '?deleteUsers=true' : ''}`,
      { method: 'DELETE' }
    );
  }

  // --- Super Admin Companies Directory ---
  async getAdminCompanies(): Promise<CompanyDirectoryItem[]> {
    return this.request<CompanyDirectoryItem[]>('/admin/companies/all');
  }

  async getAdminCompanyUsers(companyId: string): Promise<{ company: any; subscription: any; users: any[] }> {
    return this.request<{ company: any; subscription: any; users: any[] }>(`/admin/companies/${companyId}/users`);
  }

  async registerCompanyDirect(data: any): Promise<CompanyDirectoryItem> {
    return this.request<CompanyDirectoryItem>('/admin/companies/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateAdminCompanyStatus(id: string, data: { isVerified?: boolean; status?: string }): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/admin/companies/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  // --- Super Admin CMS Pages ---
  async getCmsPages(locale?: string): Promise<CmsPageItem[]> {
    const query = locale ? `?locale=${encodeURIComponent(locale)}` : '';
    return this.request<CmsPageItem[]>(`/admin/cms/pages${query}`);
  }

  async getCmsPageById(id: string): Promise<CmsPageItem> {
    return this.request<CmsPageItem>(`/admin/cms/pages/${id}`);
  }

  async getCmsPageBySlug(slug: string, locale = 'en'): Promise<CmsPageItem> {
    return this.request<CmsPageItem>(
      `/admin/cms/pages/slug/${encodeURIComponent(slug)}?locale=${encodeURIComponent(locale)}`
    );
  }

  async saveCmsPage(page: Partial<CmsPageItem>): Promise<CmsPageItem> {
    if (page.id) {
      return this.request<CmsPageItem>(`/admin/cms/pages/${page.id}`, {
        method: 'PUT',
        body: JSON.stringify(page),
      });
    }
    return this.request<CmsPageItem>('/admin/cms/pages', {
      method: 'POST',
      body: JSON.stringify(page),
    });
  }

  async syncDefaultCmsPages(reset = false): Promise<{
    removedDuplicates: number;
    upserted: number;
    total: number;
    pages: CmsPageItem[];
  }> {
    return this.request(`/admin/cms/sync-defaults${reset ? '?reset=true' : ''}`, {
      method: 'POST',
    });
  }

  async deleteCmsPage(id: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/admin/cms/pages/${id}`, {
      method: 'DELETE',
    });
  }

  // --- Super Admin Blogs & Categories ---
  async getBlogPosts(params?: { categorySlug?: string; search?: string }): Promise<BlogPostItem[]> {
    const sp = new URLSearchParams();
    if (params?.categorySlug) sp.append('categorySlug', params.categorySlug);
    if (params?.search) sp.append('search', params.search);
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return this.request<BlogPostItem[]>(`/admin/blogs/posts${qs}`);
  }

  async saveBlogPost(post: Partial<BlogPostItem>): Promise<BlogPostItem> {
    return this.request<BlogPostItem>('/admin/blogs/posts', {
      method: 'POST',
      body: JSON.stringify(post),
    });
  }

  async deleteBlogPost(id: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/admin/blogs/posts/${id}`, {
      method: 'DELETE',
    });
  }

  async getBlogCategories(): Promise<BlogCategoryItem[]> {
    return this.request<BlogCategoryItem[]>('/admin/blogs/categories');
  }

  async saveBlogCategory(cat: Partial<BlogCategoryItem>): Promise<BlogCategoryItem> {
    return this.request<BlogCategoryItem>('/admin/blogs/categories', {
      method: 'POST',
      body: JSON.stringify(cat),
    });
  }

  // --- Super Admin SEO Configs ---
  async getSeoConfigs(): Promise<SeoConfigItem[]> {
    return this.request<SeoConfigItem[]>('/admin/seo/configs');
  }

  async saveSeoConfig(config: Partial<SeoConfigItem>): Promise<SeoConfigItem> {
    return this.request<SeoConfigItem>('/admin/seo/configs', {
      method: 'POST',
      body: JSON.stringify(config),
    });
  }

  // --- Super Admin FAQs ---
  async getFaqs(audience?: string): Promise<FaqItemData[]> {
    const qs = audience ? `?audience=${encodeURIComponent(audience)}` : '';
    return this.request<FaqItemData[]>(`/admin/faqs${qs}`);
  }

  async saveFaq(faq: Partial<FaqItemData>): Promise<FaqItemData> {
    return this.request<FaqItemData>('/admin/faqs', {
      method: 'POST',
      body: JSON.stringify(faq),
    });
  }

  async deleteFaq(id: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/admin/faqs/${id}`, {
      method: 'DELETE',
    });
  }

  // --- Government Jobs Portal (Bilingual Central & State) ---
  async getGovtJobs(params?: {
    category?: string;
    state?: string;
    sector?: string;
    search?: string;
    status?: string;
  }): Promise<GovtJobItem[]> {
    const q = new URLSearchParams();
    if (params?.category) q.set('category', params.category);
    if (params?.state) q.set('state', params.state);
    if (params?.sector) q.set('sector', params.sector);
    if (params?.search) q.set('search', params.search);
    if (params?.status) q.set('status', params.status);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return this.request<GovtJobItem[]>(`/admin/govt-jobs${qs}`);
  }

  async getGovtJob(id: string): Promise<GovtJobItem> {
    return this.request<GovtJobItem>(`/admin/govt-jobs/${id}`);
  }

  async saveGovtJob(job: Partial<GovtJobItem>): Promise<GovtJobItem> {
    if (job.id) {
      return this.request<GovtJobItem>(`/admin/govt-jobs/${job.id}`, {
        method: 'PUT',
        body: JSON.stringify(job),
      });
    }
    return this.request<GovtJobItem>('/admin/govt-jobs', {
      method: 'POST',
      body: JSON.stringify(job),
    });
  }

  async deleteGovtJob(id: string): Promise<{ success: boolean; message?: string }> {
    return this.request<{ success: boolean; message?: string }>(`/admin/govt-jobs/${id}`, {
      method: 'DELETE',
    });
  }

  async seedGovtJobDefaults(): Promise<{ success: boolean; message: string; count: number }> {
    return this.request<{ success: boolean; message: string; count: number }>('/admin/govt-jobs/seed-defaults', {
      method: 'POST',
    });
  }

  // --- Government Examination Calendar (Admin Managed) ---
  async getGovtExamCalendar(params?: { status?: string }): Promise<GovtExamCalendarItemType[]> {
    const q = new URLSearchParams();
    if (params?.status) q.set('status', params.status);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return this.request<GovtExamCalendarItemType[]>(`/admin/govt-exam-calendar${qs}`);
  }

  async saveGovtExamCalendarItem(item: Partial<GovtExamCalendarItemType>): Promise<GovtExamCalendarItemType> {
    if (item.id) {
      return this.request<GovtExamCalendarItemType>(`/admin/govt-exam-calendar/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify(item),
      });
    }
    return this.request<GovtExamCalendarItemType>('/admin/govt-exam-calendar', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  }

  async deleteGovtExamCalendarItem(id: string): Promise<{ success: boolean; message?: string }> {
    return this.request<{ success: boolean; message?: string }>(`/admin/govt-exam-calendar/${id}`, {
      method: 'DELETE',
    });
  }

  async seedGovtExamCalendarDefaults(): Promise<{ success: boolean; message: string; count: number }> {
    return this.request<{ success: boolean; message: string; count: number }>('/admin/govt-exam-calendar/seed-defaults', {
      method: 'POST',
    });
  }

  // --- Government Commission Portals Directory (Admin Managed) ---
  async getGovtCommissionPortals(params?: { status?: string }): Promise<GovtCommissionPortalType[]> {
    const q = new URLSearchParams();
    if (params?.status) q.set('status', params.status);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return this.request<GovtCommissionPortalType[]>(`/admin/govt-commission-portals${qs}`);
  }

  async saveGovtCommissionPortal(item: Partial<GovtCommissionPortalType>): Promise<GovtCommissionPortalType> {
    if (item.id) {
      return this.request<GovtCommissionPortalType>(`/admin/govt-commission-portals/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify(item),
      });
    }
    return this.request<GovtCommissionPortalType>('/admin/govt-commission-portals', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  }

  async deleteGovtCommissionPortal(id: string): Promise<{ success: boolean; message?: string }> {
    return this.request<{ success: boolean; message?: string }>(`/admin/govt-commission-portals/${id}`, {
      method: 'DELETE',
    });
  }

  async seedGovtCommissionPortalDefaults(): Promise<{ success: boolean; message: string; count: number }> {
    return this.request<{ success: boolean; message: string; count: number }>('/admin/govt-commission-portals/seed-defaults', {
      method: 'POST',
    });
  }

  // --- Super Admin Email Broadcasting ---
  async getBroadcasts(): Promise<EmailBroadcastItem[]> {
    return this.request<EmailBroadcastItem[]>('/admin/broadcasts');
  }

  async getBroadcastStats(): Promise<Record<string, number>> {
    return this.request<Record<string, number>>('/admin/broadcasts/segments/stats');
  }

  async getBroadcastRecipients(params: {
    segment?: string;
    months?: number;
    skill?: string;
    searchId?: string;
    searchName?: string;
    searchEmail?: string;
    page?: number;
    limit?: number;
  }): Promise<BroadcastRecipientResponse> {
    const sp = new URLSearchParams();
    if (params.segment) sp.append('segment', params.segment);
    if (params.months !== undefined) sp.append('months', String(params.months));
    if (params.skill) sp.append('skill', params.skill);
    if (params.searchId) sp.append('searchId', params.searchId);
    if (params.searchName) sp.append('searchName', params.searchName);
    if (params.searchEmail) sp.append('searchEmail', params.searchEmail);
    if (params.page !== undefined) sp.append('page', String(params.page));
    if (params.limit !== undefined) sp.append('limit', String(params.limit));
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return this.request<BroadcastRecipientResponse>(`/admin/broadcasts/recipients${qs}`);
  }

  async sendBroadcast(data: {
    campaignName: string;
    targetSegment: string;
    subject: string;
    htmlBody: string;
    recipientIds?: string[];
    recipientEmails?: string[];
  }): Promise<EmailBroadcastItem> {
    return this.request<EmailBroadcastItem>('/admin/broadcasts/send', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // --- Super Admin Subscription Packages & Add-ons ---
  async getPackages(planType?: 'PLAN' | 'ADDON'): Promise<SubscriptionPackageItem[]> {
    const qs = planType ? `?planType=${planType}` : '';
    return this.request<SubscriptionPackageItem[]>(`/admin/packages${qs}`);
  }

  async getAddonPacks(): Promise<SubscriptionPackageItem[]> {
    return this.request<SubscriptionPackageItem[]>('/subscriptions/addons');
  }

  async savePackage(pkg: Partial<SubscriptionPackageItem>): Promise<SubscriptionPackageItem> {
    return this.request<SubscriptionPackageItem>('/admin/packages', {
      method: 'POST',
      body: JSON.stringify(pkg),
    });
  }

  async deletePackage(id: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/admin/packages/${id}`, {
      method: 'DELETE',
    });
  }

  // --- Super Admin Master System Taxonomies ---
  async getTaxonomies(type?: string): Promise<SystemTaxonomyItem[]> {
    const qs = type ? `?type=${encodeURIComponent(type)}` : '';
    return this.request<SystemTaxonomyItem[]>(`/admin/taxonomies${qs}`);
  }

  async saveTaxonomy(item: Partial<SystemTaxonomyItem>): Promise<SystemTaxonomyItem> {
    return this.request<SystemTaxonomyItem>('/admin/taxonomies', {
      method: 'POST',
      body: JSON.stringify(item),
    });
  }

  async updateTaxonomy(id: string, item: Partial<SystemTaxonomyItem>): Promise<SystemTaxonomyItem> {
    return this.request<SystemTaxonomyItem>(`/admin/taxonomies/${id}`, {
      method: 'PUT',
      body: JSON.stringify(item),
    });
  }

  async deleteTaxonomy(id: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/admin/taxonomies/${id}`, {
      method: 'DELETE',
    });
  }

  // --- Super Admin Restricted Email Domains ---
  async getRestrictedDomains(): Promise<RestrictedDomainItem[]> {
    return this.request<RestrictedDomainItem[]>('/admin/restricted-domains');
  }

  async createRestrictedDomain(data: { domain: string; description?: string; isActive?: boolean }): Promise<RestrictedDomainItem> {
    return this.request<RestrictedDomainItem>('/admin/restricted-domains', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateRestrictedDomain(id: string, data: Partial<RestrictedDomainItem>): Promise<RestrictedDomainItem> {
    return this.request<RestrictedDomainItem>(`/admin/restricted-domains/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteRestrictedDomain(id: string): Promise<{ success: boolean }> {
    return this.request<{ success: boolean }>(`/admin/restricted-domains/${id}`, {
      method: 'DELETE',
    });
  }

  async seedDefaultRestrictedDomains(): Promise<any> {
    return this.request<any>('/admin/restricted-domains/seed-defaults', {
      method: 'POST',
    });
  }

  async checkEmailDomain(
    emailOrDomain: string,
  ): Promise<{ domain: string; restricted: boolean; alreadyRegistered?: boolean; companyName?: string; message?: string }> {
    return this.request<{ domain: string; restricted: boolean; alreadyRegistered?: boolean; companyName?: string; message?: string }>(
      `/auth/check-domain?email=${encodeURIComponent(emailOrDomain)}`,
    );
  }

  async requestDemo(data: { name: string; email?: string; phone?: string; companyName?: string; hiresCount?: string; city?: string; source?: string }): Promise<{ success: boolean; message: string; demoRequest?: DemoRequestItem }> {
    return this.request<{ success: boolean; message: string; demoRequest?: DemoRequestItem }>('/auth/request-demo', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async submitContactUs(data: { name: string; email: string; phone?: string; subject?: string; message: string }): Promise<{ success: boolean; message: string; inquiryId?: string }> {
    return this.request<{ success: boolean; message: string; inquiryId?: string }>('/auth/contact-us', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async requestPasswordResetOtp(emailOrPhone: string): Promise<{ success: boolean; message: string; expiresInSeconds?: number }> {
    return this.request<{ success: boolean; message: string; expiresInSeconds?: number }>('/auth/forgot-password/request-otp', {
      method: 'POST',
      body: JSON.stringify({ email: emailOrPhone, identifier: emailOrPhone }),
    });
  }

  async resetPassword(data: { email: string; otp: string; newPassword: string }): Promise<{ success: boolean; message: string; user?: any; accessToken?: string }> {
    return this.request<{ success: boolean; message: string; user?: any; accessToken?: string }>('/auth/forgot-password/reset', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // --- Recruiter ATS Applications & Pipeline ---
  async getAtsApplications(
    params?: { jobId?: string; tenantId?: string; candidateId?: string; userId?: string } | string,
  ): Promise<AtsApplicationItem[]> {
    let qs = '';
    if (typeof params === 'string') {
      qs = `?jobId=${encodeURIComponent(params)}`;
    } else if (params && typeof params === 'object') {
      const parts: string[] = [];
      if (params.jobId) parts.push(`jobId=${encodeURIComponent(params.jobId)}`);
      if (params.tenantId) parts.push(`tenantId=${encodeURIComponent(params.tenantId)}`);
      if (params.candidateId) parts.push(`candidateId=${encodeURIComponent(params.candidateId)}`);
      if (params.userId) parts.push(`userId=${encodeURIComponent(params.userId)}`);
      if (parts.length > 0) qs = `?${parts.join('&')}`;
    }
    return this.request<AtsApplicationItem[]>(`/applications${qs}`);
  }

  async updateAtsStage(id: string, stage: string, rating?: number): Promise<AtsApplicationItem> {
    return this.request<AtsApplicationItem>(`/applications/${id}/stage`, {
      method: 'PATCH',
      body: JSON.stringify({ stage, rating }),
    });
  }

  // --- Super Admin Login Activity & Audit Logs ---
  async getLoginActivities(params?: {
    page?: number;
    limit?: number;
    status?: string;
    role?: string;
    method?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<PaginatedLoginActivities> {
    const sp = new URLSearchParams();
    if (params?.page) sp.append('page', String(params.page));
    if (params?.limit) sp.append('limit', String(params.limit));
    if (params?.status) sp.append('status', params.status);
    if (params?.role) sp.append('role', params.role);
    if (params?.method) sp.append('method', params.method);
    if (params?.search) sp.append('search', params.search);
    if (params?.startDate) sp.append('startDate', params.startDate);
    if (params?.endDate) sp.append('endDate', params.endDate);
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return this.request<PaginatedLoginActivities>(`/admin/login-activities${qs}`);
  }

  async getLoginActivityStats(): Promise<LoginActivityStats> {
    return this.request<LoginActivityStats>('/admin/login-activities/stats');
  }

  async seedDemoLoginActivities(): Promise<{ message: string; count: number }> {
    return this.request<{ message: string; count: number }>('/admin/login-activities/seed-demo', {
      method: 'POST',
    });
  }

  async clearLoginActivities(olderThanDays?: number): Promise<{ message: string }> {
    const qs = olderThanDays ? `?olderThanDays=${olderThanDays}` : '';
    return this.request<{ message: string }>(`/admin/login-activities/clear${qs}`, {
      method: 'DELETE',
    });
  }

  // --- Super Admin Demo Requests & Hiring Leads ---
  async getDemoRequests(params?: {
    page?: number;
    limit?: number;
    status?: string;
    source?: string;
    search?: string;
  }): Promise<PaginatedDemoRequests> {
    const sp = new URLSearchParams();
    if (params?.page) sp.append('page', String(params.page));
    if (params?.limit) sp.append('limit', String(params.limit));
    if (params?.status) sp.append('status', params.status);
    if (params?.source) sp.append('source', params.source);
    if (params?.search) sp.append('search', params.search);
    const qs = sp.toString() ? `?${sp.toString()}` : '';
    return this.request<PaginatedDemoRequests>(`/admin/demo-requests${qs}`);
  }

  async getDemoRequestStats(): Promise<DemoRequestStats> {
    return this.request<DemoRequestStats>('/admin/demo-requests/stats');
  }

  async updateDemoRequestStatus(
    id: string,
    data: { status: DemoRequestStatus; notes?: string },
  ): Promise<DemoRequestItem> {
    return this.request<DemoRequestItem>(`/admin/demo-requests/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteDemoRequest(id: string): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>(`/admin/demo-requests/${id}`, {
      method: 'DELETE',
    });
  }

  async seedDemoRequests(): Promise<{ message: string; count: number }> {
    return this.request<{ message: string; count: number }>('/admin/demo-requests/seed-demo', {
      method: 'POST',
    });
  }
}
