"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.JobPortalSdk = void 0;
class JobPortalSdk {
    baseUrl;
    token = null;
    constructor(baseUrl) {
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
    getBaseUrl() {
        return this.baseUrl;
    }
    setToken(token) {
        this.token = token;
        if (typeof window !== 'undefined') {
            if (token) {
                localStorage.setItem('jp_access_token', token);
            }
            else {
                localStorage.removeItem('jp_access_token');
            }
        }
    }
    getToken() {
        return this.token;
    }
    async request(endpoint, options = {}) {
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers,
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
        return response.json();
    }
    // Auth Methods
    async login(email, password_hash) {
        const data = await this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password: password_hash }),
        });
        this.setToken(data.accessToken);
        return data;
    }
    async employerLogin(email, password) {
        return this.request('/auth/employer/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
    }
    async sendEmployerTwoFactorOtp(challengeToken, channel) {
        return this.request('/auth/employer/send-2fa', {
            method: 'POST',
            body: JSON.stringify({ challengeToken, channel }),
        });
    }
    async verifyEmployerTwoFactor(challengeToken, otp) {
        const data = await this.request('/auth/employer/verify-2fa', {
            method: 'POST',
            body: JSON.stringify({ challengeToken, otp }),
        });
        this.setToken(data.accessToken);
        return data;
    }
    async resendEmployerTwoFactorOtp(challengeToken, channel) {
        return this.request('/auth/employer/resend-2fa', {
            method: 'POST',
            body: JSON.stringify({ challengeToken, channel }),
        });
    }
    async requestOtp(identifier) {
        return this.request('/auth/request-otp', {
            method: 'POST',
            body: JSON.stringify({ identifier }),
        });
    }
    async verifyOtp(identifier, otp, userId) {
        const data = await this.request('/auth/verify-otp', {
            method: 'POST',
            body: JSON.stringify({ identifier, otp, userId }),
        });
        this.setToken(data.accessToken);
        return data;
    }
    async shareJob(shareData) {
        return this.request('/auth/share-job', {
            method: 'POST',
            body: JSON.stringify(shareData),
        });
    }
    async getCurrentUser() {
        return this.request('/auth/me');
    }
    // Candidate Profile Methods
    async getCandidateProfile(id) {
        return this.request(`/candidates/${id}`);
    }
    async updateCandidateProfile(id, profileData) {
        return this.request(`/candidates/${id}`, {
            method: 'PUT',
            body: JSON.stringify(profileData),
        });
    }
    async uploadResume(file) {
        const formData = new FormData();
        formData.append('file', file);
        const headers = {};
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
    async uploadAvatar(file) {
        const formData = new FormData();
        formData.append('file', file);
        const headers = {};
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
    async uploadCompanyLogo(tenantId, file) {
        const formData = new FormData();
        formData.append('file', file);
        const headers = {};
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
    async uploadCompanyGstCertificate(tenantId, file) {
        const formData = new FormData();
        formData.append('file', file);
        const headers = {};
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
    async searchCandidates(params) {
        const searchParams = new URLSearchParams();
        if (params?.skill)
            searchParams.append('skill', params.skill);
        if (params?.query)
            searchParams.append('query', params.query);
        if (params?.excludeKeywords)
            searchParams.append('excludeKeywords', params.excludeKeywords);
        if (params?.searchIn)
            searchParams.append('searchIn', params.searchIn);
        if (params?.noticePeriod)
            searchParams.append('noticePeriod', params.noticePeriod);
        if (params?.city)
            searchParams.append('city', params.city);
        if (params?.location)
            searchParams.append('location', params.location);
        if (params?.minExp !== undefined)
            searchParams.append('minExp', params.minExp.toString());
        if (params?.maxExp !== undefined)
            searchParams.append('maxExp', params.maxExp.toString());
        if (params?.minSalary !== undefined)
            searchParams.append('minSalary', params.minSalary.toString());
        if (params?.maxSalary !== undefined)
            searchParams.append('maxSalary', params.maxSalary.toString());
        if (params?.company)
            searchParams.append('company', params.company);
        if (params?.designation)
            searchParams.append('designation', params.designation);
        if (params?.activeIn)
            searchParams.append('activeIn', params.activeIn);
        if (params?.page !== undefined)
            searchParams.append('page', params.page.toString());
        if (params?.limit !== undefined)
            searchParams.append('limit', params.limit.toString());
        if (params?.sortBy)
            searchParams.append('sortBy', params.sortBy);
        const queryString = searchParams.toString() ? `?${searchParams.toString()}` : '';
        return this.request(`/candidates${queryString}`);
    }
    async toggleSaveJob(candidateId, jobId) {
        return this.request(`/candidates/${candidateId}/saved-jobs/${jobId}`, {
            method: 'POST',
        });
    }
    async getSavedJobs(candidateId) {
        return this.request(`/candidates/${candidateId}/saved-jobs`);
    }
    async inviteCandidate(data) {
        return this.request('/candidates/invite', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }
    // Theme Management Methods (Super Admin & Public Theme sync)
    async getActiveTheme() {
        return this.request('/theme/active');
    }
    async updateActiveTheme(themeData) {
        return this.request('/theme/active', {
            method: 'PUT',
            body: JSON.stringify(themeData),
        });
    }
    async resetThemeToPreset(presetId) {
        return this.request(`/theme/reset/${presetId}`, {
            method: 'POST',
        });
    }
    // Platform App Config Methods (Super Admin Platform Settings)
    async getAppConfig() {
        return this.request('/admin/app-config');
    }
    async updateAppConfig(config) {
        return this.request('/admin/app-config', {
            method: 'PUT',
            body: JSON.stringify(config),
        });
    }
    async getJobs(params) {
        const searchParams = new URLSearchParams();
        if (params?.category)
            searchParams.append('category', params.category);
        if (params?.query)
            searchParams.append('query', params.query);
        if (params?.tenantId)
            searchParams.append('tenantId', params.tenantId);
        if (params?.location)
            searchParams.append('location', params.location);
        if (params?.experienceLevel)
            searchParams.append('experienceLevel', params.experienceLevel);
        if (params?.minExp !== undefined)
            searchParams.append('minExp', params.minExp.toString());
        if (params?.maxExp !== undefined)
            searchParams.append('maxExp', params.maxExp.toString());
        if (params?.skills)
            searchParams.append('skills', params.skills);
        const queryString = searchParams.toString() ? `?${searchParams.toString()}` : '';
        return this.request(`/jobs${queryString}`);
    }
    async getJobListings(params) {
        return this.getJobs(params);
    }
    async getJobById(id) {
        return this.request(`/jobs/${id}`);
    }
    async createJob(jobData) {
        return this.request('/jobs', {
            method: 'POST',
            body: JSON.stringify(jobData),
        });
    }
    async repostJob(id, jobData) {
        return this.request(`/jobs/${id}/repost`, {
            method: 'POST',
            body: JSON.stringify(jobData),
        });
    }
    async updateJob(id, jobData) {
        return this.request(`/jobs/${id}`, {
            method: 'PUT',
            body: JSON.stringify(jobData),
        });
    }
    async deleteJob(id) {
        return this.request(`/jobs/${id}`, {
            method: 'DELETE',
        });
    }
    async featureJob(id) {
        return this.request(`/jobs/${id}/feature`, {
            method: 'POST',
        });
    }
    async unfeatureJob(id) {
        return this.request(`/jobs/${id}/unfeature`, {
            method: 'POST',
        });
    }
    // Admin Dashboard Metrics
    async getDashboardMetrics() {
        return this.request('/admin/metrics');
    }
    // Subscriptions, Quota Consumption & Billing Transactions
    async getCurrentSubscription(tenantId) {
        const q = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
        return this.request(`/subscriptions/current${q}`);
    }
    async getBillingTransactions(tenantId) {
        const q = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
        return this.request(`/subscriptions/transactions${q}`);
    }
    async upgradeSubscriptionPlan(planCode, billingCycle = 'monthly', tenantId, paymentMethod) {
        return this.request('/subscriptions/upgrade', {
            method: 'POST',
            body: JSON.stringify({ planCode, billingCycle, tenantId, paymentMethod }),
        });
    }
    async purchaseQuotaTopup(topupType, tenantId, paymentMethod) {
        return this.request('/subscriptions/topup', {
            method: 'POST',
            body: JSON.stringify({ topupType, tenantId, paymentMethod }),
        });
    }
    async trackResumeDownload(candidateId, tenantId, actionType, userId) {
        return this.request('/subscriptions/consume-download', {
            method: 'POST',
            body: JSON.stringify({ candidateId, tenantId, actionType, userId }),
        });
    }
    // --- Razorpay Payment Gateway Integration ---
    async createRazorpayOrder(payload) {
        return this.request('/subscriptions/razorpay/create-order', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    }
    async verifyRazorpayPayment(payload) {
        return this.request('/subscriptions/razorpay/verify-payment', {
            method: 'POST',
            body: JSON.stringify(payload),
        });
    }
    async getAdminTransactions() {
        return this.request('/admin/transactions');
    }
    // Master Locations (Cities, States, Countries)
    async getLocations(params) {
        const searchParams = new URLSearchParams();
        if (params?.q)
            searchParams.append('q', params.q);
        if (params?.popular !== undefined)
            searchParams.append('popular', String(params.popular));
        if (params?.includeInactive)
            searchParams.append('includeInactive', 'true');
        const qs = searchParams.toString() ? `?${searchParams.toString()}` : '';
        return this.request(`/admin/locations${qs}`);
    }
    async createLocation(location) {
        return this.request('/admin/locations', {
            method: 'POST',
            body: JSON.stringify(location),
        });
    }
    async updateLocation(id, location) {
        return this.request(`/admin/locations/${id}`, {
            method: 'PUT',
            body: JSON.stringify(location),
        });
    }
    async deleteLocation(id) {
        return this.request(`/admin/locations/${id}`, {
            method: 'DELETE',
        });
    }
    // Skills & Workday-style Taxonomy
    async getSkills() {
        return this.request('/admin/skills');
    }
    async suggestSkills(query) {
        const q = encodeURIComponent(query || '');
        return this.request(`/admin/skills/suggest?q=${q}`);
    }
    async createSkill(skill) {
        return this.request('/admin/skills', {
            method: 'POST',
            body: JSON.stringify(skill),
        });
    }
    async updateSkill(id, skill) {
        return this.request(`/admin/skills/${id}`, {
            method: 'PUT',
            body: JSON.stringify(skill),
        });
    }
    async deleteSkill(id) {
        return this.request(`/admin/skills/${id}`, {
            method: 'DELETE',
        });
    }
    // Experience Ranges
    async getExperienceRanges() {
        return this.request('/admin/experience-ranges');
    }
    async createExperienceRange(range) {
        return this.request('/admin/experience-ranges', {
            method: 'POST',
            body: JSON.stringify(range),
        });
    }
    async updateExperienceRange(id, range) {
        return this.request(`/admin/experience-ranges/${id}`, {
            method: 'PUT',
            body: JSON.stringify(range),
        });
    }
    async deleteExperienceRange(id) {
        return this.request(`/admin/experience-ranges/${id}`, {
            method: 'DELETE',
        });
    }
    // --- Super Admin User Profiles ---
    async getAdminProfiles(role, search) {
        const params = new URLSearchParams();
        if (role)
            params.append('role', role);
        if (search)
            params.append('search', search);
        const qs = params.toString() ? `?${params.toString()}` : '';
        return this.request(`/admin/users/profiles${qs}`);
    }
    async createAdminUser(data) {
        return this.request('/admin/users/create', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }
    async updateAdminUserStatus(id, status) {
        return this.request(`/admin/users/${id}/status`, {
            method: 'PUT',
            body: JSON.stringify({ status }),
        });
    }
    async updateAdminUserProfile(id, data) {
        return this.request(`/admin/users/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    }
    async resetAdminUserPassword(id, password) {
        return this.request(`/admin/users/${id}/reset-password`, {
            method: 'PUT',
            body: JSON.stringify({ password }),
        });
    }
    async deleteAdminUser(id) {
        return this.request(`/admin/users/${id}`, {
            method: 'DELETE',
        });
    }
    // --- Super Admin Cross-Company Jobs ---
    async getAdminJobs(params) {
        const sp = new URLSearchParams();
        if (params?.tenantId)
            sp.append('tenantId', params.tenantId);
        if (params?.search)
            sp.append('search', params.search);
        const qs = sp.toString() ? `?${sp.toString()}` : '';
        return this.request(`/admin/jobs/all${qs}`);
    }
    async postJobAsCompany(jobData) {
        return this.request('/admin/jobs/post-as-company', {
            method: 'POST',
            body: JSON.stringify(jobData),
        });
    }
    async updateAdminJobStatus(id, status, isFeatured, expiresAt) {
        return this.request(`/admin/jobs/${id}/status`, {
            method: 'PUT',
            body: JSON.stringify({ status, isFeatured, expiresAt }),
        });
    }
    async updateAdminJobExpiry(id, expiresAt) {
        return this.request(`/admin/jobs/${id}/expiry`, {
            method: 'PUT',
            body: JSON.stringify({ expiresAt }),
        });
    }
    async bulkRenewAdminJobs(days = 30, jobIds) {
        return this.request('/admin/jobs/bulk-renew', {
            method: 'POST',
            body: JSON.stringify({ days, jobIds }),
        });
    }
    async updateAdminJob(id, jobData) {
        return this.request(`/admin/jobs/${id}`, {
            method: 'PUT',
            body: JSON.stringify(jobData),
        });
    }
    async deleteAdminJob(id) {
        return this.request(`/admin/jobs/${id}`, {
            method: 'DELETE',
        });
    }
    // --- Super Admin Companies / Tenants ---
    async updateAdminTenant(id, data) {
        return this.request(`/admin/tenants/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    }
    async deleteAdminTenant(id, deleteUsers = false) {
        return this.request(`/admin/tenants/${id}${deleteUsers ? '?deleteUsers=true' : ''}`, { method: 'DELETE' });
    }
    // --- Super Admin Companies Directory ---
    async getAdminCompanies() {
        return this.request('/admin/companies/all');
    }
    async getAdminCompanyUsers(companyId) {
        return this.request(`/admin/companies/${companyId}/users`);
    }
    async registerCompanyDirect(data) {
        return this.request('/admin/companies/register', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }
    async updateAdminCompanyStatus(id, data) {
        return this.request(`/admin/companies/${id}/status`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    }
    // --- Super Admin CMS Pages ---
    async getCmsPages(locale) {
        const query = locale ? `?locale=${encodeURIComponent(locale)}` : '';
        return this.request(`/admin/cms/pages${query}`);
    }
    async getCmsPageById(id) {
        return this.request(`/admin/cms/pages/${id}`);
    }
    async getCmsPageBySlug(slug, locale = 'en') {
        return this.request(`/admin/cms/pages/slug/${encodeURIComponent(slug)}?locale=${encodeURIComponent(locale)}`);
    }
    async saveCmsPage(page) {
        if (page.id) {
            return this.request(`/admin/cms/pages/${page.id}`, {
                method: 'PUT',
                body: JSON.stringify(page),
            });
        }
        return this.request('/admin/cms/pages', {
            method: 'POST',
            body: JSON.stringify(page),
        });
    }
    async syncDefaultCmsPages(reset = false) {
        return this.request(`/admin/cms/sync-defaults${reset ? '?reset=true' : ''}`, {
            method: 'POST',
        });
    }
    async deleteCmsPage(id) {
        return this.request(`/admin/cms/pages/${id}`, {
            method: 'DELETE',
        });
    }
    // --- Super Admin Blogs & Categories ---
    async getBlogPosts(params) {
        const sp = new URLSearchParams();
        if (params?.categorySlug)
            sp.append('categorySlug', params.categorySlug);
        if (params?.search)
            sp.append('search', params.search);
        const qs = sp.toString() ? `?${sp.toString()}` : '';
        return this.request(`/admin/blogs/posts${qs}`);
    }
    async saveBlogPost(post) {
        return this.request('/admin/blogs/posts', {
            method: 'POST',
            body: JSON.stringify(post),
        });
    }
    async deleteBlogPost(id) {
        return this.request(`/admin/blogs/posts/${id}`, {
            method: 'DELETE',
        });
    }
    async getBlogCategories() {
        return this.request('/admin/blogs/categories');
    }
    async saveBlogCategory(cat) {
        return this.request('/admin/blogs/categories', {
            method: 'POST',
            body: JSON.stringify(cat),
        });
    }
    // --- Super Admin SEO Configs ---
    async getSeoConfigs() {
        return this.request('/admin/seo/configs');
    }
    async saveSeoConfig(config) {
        return this.request('/admin/seo/configs', {
            method: 'POST',
            body: JSON.stringify(config),
        });
    }
    // --- Super Admin FAQs ---
    async getFaqs(audience) {
        const qs = audience ? `?audience=${encodeURIComponent(audience)}` : '';
        return this.request(`/admin/faqs${qs}`);
    }
    async saveFaq(faq) {
        return this.request('/admin/faqs', {
            method: 'POST',
            body: JSON.stringify(faq),
        });
    }
    async deleteFaq(id) {
        return this.request(`/admin/faqs/${id}`, {
            method: 'DELETE',
        });
    }
    // --- Government Jobs Portal (Bilingual Central & State) ---
    async getGovtJobs(params) {
        const q = new URLSearchParams();
        if (params?.category)
            q.set('category', params.category);
        if (params?.state)
            q.set('state', params.state);
        if (params?.sector)
            q.set('sector', params.sector);
        if (params?.search)
            q.set('search', params.search);
        if (params?.status)
            q.set('status', params.status);
        const qs = q.toString() ? `?${q.toString()}` : '';
        return this.request(`/admin/govt-jobs${qs}`);
    }
    async getGovtJob(id) {
        return this.request(`/admin/govt-jobs/${id}`);
    }
    async saveGovtJob(job) {
        if (job.id) {
            return this.request(`/admin/govt-jobs/${job.id}`, {
                method: 'PUT',
                body: JSON.stringify(job),
            });
        }
        return this.request('/admin/govt-jobs', {
            method: 'POST',
            body: JSON.stringify(job),
        });
    }
    async deleteGovtJob(id) {
        return this.request(`/admin/govt-jobs/${id}`, {
            method: 'DELETE',
        });
    }
    async seedGovtJobDefaults() {
        return this.request('/admin/govt-jobs/seed-defaults', {
            method: 'POST',
        });
    }
    // --- Government Examination Calendar (Admin Managed) ---
    async getGovtExamCalendar(params) {
        const q = new URLSearchParams();
        if (params?.status)
            q.set('status', params.status);
        const qs = q.toString() ? `?${q.toString()}` : '';
        return this.request(`/admin/govt-exam-calendar${qs}`);
    }
    async saveGovtExamCalendarItem(item) {
        if (item.id) {
            return this.request(`/admin/govt-exam-calendar/${item.id}`, {
                method: 'PUT',
                body: JSON.stringify(item),
            });
        }
        return this.request('/admin/govt-exam-calendar', {
            method: 'POST',
            body: JSON.stringify(item),
        });
    }
    async deleteGovtExamCalendarItem(id) {
        return this.request(`/admin/govt-exam-calendar/${id}`, {
            method: 'DELETE',
        });
    }
    async seedGovtExamCalendarDefaults() {
        return this.request('/admin/govt-exam-calendar/seed-defaults', {
            method: 'POST',
        });
    }
    // --- Government Commission Portals Directory (Admin Managed) ---
    async getGovtCommissionPortals(params) {
        const q = new URLSearchParams();
        if (params?.status)
            q.set('status', params.status);
        const qs = q.toString() ? `?${q.toString()}` : '';
        return this.request(`/admin/govt-commission-portals${qs}`);
    }
    async saveGovtCommissionPortal(item) {
        if (item.id) {
            return this.request(`/admin/govt-commission-portals/${item.id}`, {
                method: 'PUT',
                body: JSON.stringify(item),
            });
        }
        return this.request('/admin/govt-commission-portals', {
            method: 'POST',
            body: JSON.stringify(item),
        });
    }
    async deleteGovtCommissionPortal(id) {
        return this.request(`/admin/govt-commission-portals/${id}`, {
            method: 'DELETE',
        });
    }
    async seedGovtCommissionPortalDefaults() {
        return this.request('/admin/govt-commission-portals/seed-defaults', {
            method: 'POST',
        });
    }
    // --- Super Admin Email Broadcasting ---
    async getBroadcasts() {
        return this.request('/admin/broadcasts');
    }
    async getBroadcastStats() {
        return this.request('/admin/broadcasts/segments/stats');
    }
    async getBroadcastRecipients(params) {
        const sp = new URLSearchParams();
        if (params.segment)
            sp.append('segment', params.segment);
        if (params.months !== undefined)
            sp.append('months', String(params.months));
        if (params.skill)
            sp.append('skill', params.skill);
        if (params.searchId)
            sp.append('searchId', params.searchId);
        if (params.searchName)
            sp.append('searchName', params.searchName);
        if (params.searchEmail)
            sp.append('searchEmail', params.searchEmail);
        if (params.page !== undefined)
            sp.append('page', String(params.page));
        if (params.limit !== undefined)
            sp.append('limit', String(params.limit));
        const qs = sp.toString() ? `?${sp.toString()}` : '';
        return this.request(`/admin/broadcasts/recipients${qs}`);
    }
    async sendBroadcast(data) {
        return this.request('/admin/broadcasts/send', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }
    // --- Super Admin Subscription Packages & Add-ons ---
    async getPackages(planType) {
        const qs = planType ? `?planType=${planType}` : '';
        return this.request(`/admin/packages${qs}`);
    }
    async getAddonPacks() {
        return this.request('/subscriptions/addons');
    }
    async savePackage(pkg) {
        return this.request('/admin/packages', {
            method: 'POST',
            body: JSON.stringify(pkg),
        });
    }
    async deletePackage(id) {
        return this.request(`/admin/packages/${id}`, {
            method: 'DELETE',
        });
    }
    // --- Super Admin Master System Taxonomies ---
    async getTaxonomies(type) {
        const qs = type ? `?type=${encodeURIComponent(type)}` : '';
        return this.request(`/admin/taxonomies${qs}`);
    }
    async saveTaxonomy(item) {
        return this.request('/admin/taxonomies', {
            method: 'POST',
            body: JSON.stringify(item),
        });
    }
    async updateTaxonomy(id, item) {
        return this.request(`/admin/taxonomies/${id}`, {
            method: 'PUT',
            body: JSON.stringify(item),
        });
    }
    async deleteTaxonomy(id) {
        return this.request(`/admin/taxonomies/${id}`, {
            method: 'DELETE',
        });
    }
    // --- Super Admin Restricted Email Domains ---
    async getRestrictedDomains() {
        return this.request('/admin/restricted-domains');
    }
    async createRestrictedDomain(data) {
        return this.request('/admin/restricted-domains', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }
    async updateRestrictedDomain(id, data) {
        return this.request(`/admin/restricted-domains/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    }
    async deleteRestrictedDomain(id) {
        return this.request(`/admin/restricted-domains/${id}`, {
            method: 'DELETE',
        });
    }
    async seedDefaultRestrictedDomains() {
        return this.request('/admin/restricted-domains/seed-defaults', {
            method: 'POST',
        });
    }
    async checkEmailDomain(emailOrDomain) {
        return this.request(`/auth/check-domain?email=${encodeURIComponent(emailOrDomain)}`);
    }
    async requestDemo(data) {
        return this.request('/auth/request-demo', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }
    async submitContactUs(data) {
        return this.request('/auth/contact-us', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }
    async requestPasswordResetOtp(emailOrPhone) {
        return this.request('/auth/forgot-password/request-otp', {
            method: 'POST',
            body: JSON.stringify({ email: emailOrPhone, identifier: emailOrPhone }),
        });
    }
    async resetPassword(data) {
        return this.request('/auth/forgot-password/reset', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    }
    // --- Recruiter ATS Applications & Pipeline ---
    async getAtsApplications(params) {
        let qs = '';
        if (typeof params === 'string') {
            qs = `?jobId=${encodeURIComponent(params)}`;
        }
        else if (params && typeof params === 'object') {
            const parts = [];
            if (params.jobId)
                parts.push(`jobId=${encodeURIComponent(params.jobId)}`);
            if (params.tenantId)
                parts.push(`tenantId=${encodeURIComponent(params.tenantId)}`);
            if (params.candidateId)
                parts.push(`candidateId=${encodeURIComponent(params.candidateId)}`);
            if (params.userId)
                parts.push(`userId=${encodeURIComponent(params.userId)}`);
            if (parts.length > 0)
                qs = `?${parts.join('&')}`;
        }
        return this.request(`/applications${qs}`);
    }
    async updateAtsStage(id, stage, rating) {
        return this.request(`/applications/${id}/stage`, {
            method: 'PATCH',
            body: JSON.stringify({ stage, rating }),
        });
    }
    // --- Super Admin Login Activity & Audit Logs ---
    async getLoginActivities(params) {
        const sp = new URLSearchParams();
        if (params?.page)
            sp.append('page', String(params.page));
        if (params?.limit)
            sp.append('limit', String(params.limit));
        if (params?.status)
            sp.append('status', params.status);
        if (params?.role)
            sp.append('role', params.role);
        if (params?.method)
            sp.append('method', params.method);
        if (params?.search)
            sp.append('search', params.search);
        if (params?.startDate)
            sp.append('startDate', params.startDate);
        if (params?.endDate)
            sp.append('endDate', params.endDate);
        const qs = sp.toString() ? `?${sp.toString()}` : '';
        return this.request(`/admin/login-activities${qs}`);
    }
    async getLoginActivityStats() {
        return this.request('/admin/login-activities/stats');
    }
    async seedDemoLoginActivities() {
        return this.request('/admin/login-activities/seed-demo', {
            method: 'POST',
        });
    }
    async clearLoginActivities(olderThanDays) {
        const qs = olderThanDays ? `?olderThanDays=${olderThanDays}` : '';
        return this.request(`/admin/login-activities/clear${qs}`, {
            method: 'DELETE',
        });
    }
    // --- Super Admin Demo Requests & Hiring Leads ---
    async getDemoRequests(params) {
        const sp = new URLSearchParams();
        if (params?.page)
            sp.append('page', String(params.page));
        if (params?.limit)
            sp.append('limit', String(params.limit));
        if (params?.status)
            sp.append('status', params.status);
        if (params?.source)
            sp.append('source', params.source);
        if (params?.search)
            sp.append('search', params.search);
        const qs = sp.toString() ? `?${sp.toString()}` : '';
        return this.request(`/admin/demo-requests${qs}`);
    }
    async getDemoRequestStats() {
        return this.request('/admin/demo-requests/stats');
    }
    async updateDemoRequestStatus(id, data) {
        return this.request(`/admin/demo-requests/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        });
    }
    async deleteDemoRequest(id) {
        return this.request(`/admin/demo-requests/${id}`, {
            method: 'DELETE',
        });
    }
    async seedDemoRequests() {
        return this.request('/admin/demo-requests/seed-demo', {
            method: 'POST',
        });
    }
}
exports.JobPortalSdk = JobPortalSdk;
