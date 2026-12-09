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
Object.defineProperty(exports, "__esModule", { value: true });
exports.JobsService = void 0;
exports.normalizeEmploymentType = normalizeEmploymentType;
exports.normalizeExperienceLevel = normalizeExperienceLevel;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const job_posting_entity_1 = require("./entities/job-posting.entity");
const tenant_entity_1 = require("../tenants/entities/tenant.entity");
const user_entity_1 = require("../users/entities/user.entity");
const tenant_subscription_entity_1 = require("../subscriptions/entities/tenant-subscription.entity");
function normalizeEmploymentType(input) {
    if (!input)
        return job_posting_entity_1.EmploymentType.FULL_TIME;
    const s = String(input).trim().toLowerCase();
    if (s.includes('part'))
        return job_posting_entity_1.EmploymentType.PART_TIME;
    if (s.includes('contract') || s.includes('freelance') || s.includes('consult'))
        return job_posting_entity_1.EmploymentType.CONTRACT;
    if (s.includes('intern') || s.includes('trainee') || s.includes('student'))
        return job_posting_entity_1.EmploymentType.INTERNSHIP;
    if (s.includes('remote'))
        return job_posting_entity_1.EmploymentType.REMOTE;
    if (s.includes('full') || s.includes('perm'))
        return job_posting_entity_1.EmploymentType.FULL_TIME;
    const match = Object.values(job_posting_entity_1.EmploymentType).find((v) => v.toLowerCase() === s || v.toLowerCase().replace('-', ' ') === s.replace('-', ' '));
    if (match)
        return match;
    return job_posting_entity_1.EmploymentType.FULL_TIME;
}
function normalizeExperienceLevel(input) {
    if (!input)
        return job_posting_entity_1.ExperienceLevel.MID;
    const s = String(input).trim().toLowerCase();
    if (s.includes('entry') || s.includes('fresher') || s.includes('trainee') || s.includes('student') || s.includes('intern')) {
        return job_posting_entity_1.ExperienceLevel.ENTRY;
    }
    if (s.includes('senior') || s.includes('sr')) {
        return job_posting_entity_1.ExperienceLevel.SENIOR;
    }
    if (s.includes('lead') || s.includes('head') || s.includes('principal') || s.includes('manager')) {
        return job_posting_entity_1.ExperienceLevel.LEAD;
    }
    if (s.includes('exec') || s.includes('director') || s.includes('president') || s.includes('ceo') || s.includes('gm') || s.includes('vp')) {
        return job_posting_entity_1.ExperienceLevel.EXECUTIVE;
    }
    if (s.includes('mid') || s.includes('experien') || s.includes('prof')) {
        return job_posting_entity_1.ExperienceLevel.MID;
    }
    const match = Object.values(job_posting_entity_1.ExperienceLevel).find((v) => v.toLowerCase() === s);
    if (match)
        return match;
    return job_posting_entity_1.ExperienceLevel.MID;
}
let JobsService = class JobsService {
    constructor(jobRepo, tenantRepo, userRepo, subRepo) {
        this.jobRepo = jobRepo;
        this.tenantRepo = tenantRepo;
        this.userRepo = userRepo;
        this.subRepo = subRepo;
    }
    async onModuleInit() {
        await this.expireOverdueJobs();
        setInterval(async () => {
            try {
                await this.expireOverdueJobs();
            }
            catch (err) {
                console.error('Error in automatic job expiry background check:', err);
            }
        }, 10 * 60 * 1000);
    }
    async expireOverdueJobs() {
        const now = new Date();
        const result = await this.jobRepo.createQueryBuilder()
            .update(job_posting_entity_1.JobPosting)
            .set({ status: job_posting_entity_1.JobStatus.EXPIRED })
            .where('status = :status AND expiresAt <= :now', { status: job_posting_entity_1.JobStatus.PUBLISHED, now })
            .execute();
        return result.affected || 0;
    }
    async findAll(category, query, tenantId, location, experienceLevel, minExp, maxExp, includeExpired, skills) {
        await this.expireOverdueJobs();
        const qb = this.jobRepo.createQueryBuilder('job')
            .leftJoinAndSelect('job.tenant', 'tenant');
        const isCompanyView = Boolean(tenantId && tenantId !== 'undefined' && tenantId !== 'null');
        if (isCompanyView || includeExpired) {
            if (isCompanyView) {
                qb.where('(job.tenantId = :tenantId OR tenant.slug = :tenantId)', { tenantId });
            }
        }
        else {
            const now = new Date();
            qb.where('job.status = :status AND job.expiresAt > :now', { status: job_posting_entity_1.JobStatus.PUBLISHED, now });
        }
        if (category && category !== 'All') {
            qb.andWhere('LOWER(job.category) LIKE LOWER(:category)', { category: `%${category}%` });
        }
        if (location && location !== 'All') {
            qb.andWhere('(LOWER(job.locationCity) LIKE LOWER(:loc) OR LOWER(job.locationCountry) LIKE LOWER(:loc) OR LOWER(COALESCE(job.locationState, \'\')) LIKE LOWER(:loc))', { loc: `%${location}%` });
        }
        if (experienceLevel && experienceLevel !== 'All') {
            qb.andWhere('job.experienceLevel = :experienceLevel', { experienceLevel });
        }
        if (minExp !== undefined && !isNaN(minExp)) {
            qb.andWhere('job.maxExperience >= :minExp', { minExp });
        }
        if (maxExp !== undefined && !isNaN(maxExp)) {
            qb.andWhere('job.minExperience <= :maxExp', { maxExp });
        }
        if (query && query.trim()) {
            const terms = query.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
            if (terms.length > 1) {
                const orClauses = [];
                const orParams = {};
                terms.forEach((term, idx) => {
                    const pName = `q_term_${idx}`;
                    orParams[pName] = `%${term}%`;
                    orClauses.push(`(LOWER(job.title) LIKE :${pName} OR LOWER(job.description) LIKE :${pName} OR LOWER(tenant.name) LIKE :${pName} OR LOWER(job.category) LIKE :${pName} OR LOWER(CAST(job.skills AS CHAR)) LIKE :${pName})`);
                });
                qb.andWhere(`(${orClauses.join(' OR ')})`, orParams);
            }
            else {
                const q = query.trim().toLowerCase();
                qb.andWhere('(LOWER(job.title) LIKE :q OR LOWER(job.description) LIKE :q OR LOWER(tenant.name) LIKE :q OR LOWER(job.category) LIKE :q OR LOWER(CAST(job.skills AS CHAR)) LIKE :q)', { q: `%${q}%` });
            }
        }
        if (skills && skills.trim()) {
            const skillTerms = skills.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
            if (skillTerms.length > 0) {
                const orClauses = [];
                const orParams = {};
                skillTerms.forEach((skill, idx) => {
                    const pName = `sk_term_${idx}`;
                    orParams[pName] = `%${skill}%`;
                    orClauses.push(`(LOWER(job.title) LIKE :${pName} OR LOWER(job.description) LIKE :${pName} OR LOWER(CAST(job.skills AS CHAR)) LIKE :${pName})`);
                });
                qb.andWhere(`(${orClauses.join(' OR ')})`, orParams);
            }
        }
        qb.orderBy('job.createdAt', 'DESC');
        const jobs = await qb.getMany();
        return jobs.map((job) => this.mapToDto(job));
    }
    async findOne(id) {
        await this.expireOverdueJobs();
        const job = await this.jobRepo.findOne({
            where: { id },
            relations: { tenant: true },
        });
        if (!job) {
            throw new common_1.NotFoundException(`Job posting with ID ${id} not found`);
        }
        return this.mapToDto(job);
    }
    async resolveUserFromAuthHeader(authHeader) {
        if (!authHeader)
            return null;
        const token = authHeader.replace(/^Bearer\s+/i, '').trim();
        if (!token)
            return null;
        const uuidMatch = token.match(/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/);
        if (uuidMatch && uuidMatch[1]) {
            return await this.userRepo.findOne({ where: { id: uuidMatch[1] } });
        }
        return null;
    }
    async syncSubscriptionActiveJobs(tenantId) {
        if (!tenantId)
            return;
        const liveCount = await this.getActiveJobsCountForTenant(tenantId);
        await this.subRepo
            .createQueryBuilder()
            .update(tenant_subscription_entity_1.TenantSubscription)
            .set({ activeJobsUsed: liveCount })
            .where('tenant_id = :tenantId', { tenantId })
            .execute();
    }
    async getActiveJobsCountForTenant(tenantId) {
        await this.expireOverdueJobs();
        const tenant = await this.tenantRepo.findOne({ where: { id: tenantId } });
        if (!tenant)
            return 0;
        return await this.jobRepo.count({
            where: { tenantId: tenant.id, status: job_posting_entity_1.JobStatus.PUBLISHED },
        });
    }
    async getPlanJobLimitForTenant(tenantId) {
        const tenant = await this.tenantRepo.findOne({ where: { id: tenantId } });
        if (!tenant)
            return 2;
        const sub = await this.subRepo.findOne({
            where: { tenantId: tenant.id },
            relations: { plan: true },
        });
        return (sub?.plan?.maxActiveJobs ?? 2) + (sub?.extraActiveJobs ?? 0);
    }
    async assertAndConsumeFeaturedJobQuota(tenantId, excludeJobId, isSuperAdmin = false) {
        if (isSuperAdmin || !tenantId)
            return;
        await this.expireOverdueJobs();
        const activeFeaturedQb = this.jobRepo
            .createQueryBuilder('job')
            .where('job.tenantId = :tenantId', { tenantId })
            .andWhere('job.status = :status', { status: job_posting_entity_1.JobStatus.PUBLISHED })
            .andWhere('job.isFeatured = :isFeatured', { isFeatured: true })
            .andWhere('(job.expiresAt IS NULL OR job.expiresAt > :now)', { now: new Date() });
        if (excludeJobId) {
            activeFeaturedQb.andWhere('job.id != :excludeJobId', { excludeJobId });
        }
        const existingFeatured = await activeFeaturedQb.getOne();
        if (existingFeatured) {
            throw new common_1.ForbiddenException(`Only 1 featured job can be active at a time per company. "${existingFeatured.title}" is currently featured — please unfeature it or wait for it to close/expire first.`);
        }
        const sub = await this.subRepo.findOne({
            where: { tenantId },
            relations: { plan: true },
            order: { createdAt: 'DESC' },
        });
        if (!sub || sub.status !== tenant_subscription_entity_1.SubscriptionStatus.ACTIVE) {
            throw new common_1.ForbiddenException('An active subscription plan is required to feature a job. Please check your plan in Billing.');
        }
        if (sub.currentPeriodEnd && new Date(sub.currentPeriodEnd).getTime() <= Date.now()) {
            throw new common_1.ForbiddenException('Your subscription period has expired. Renew your plan in Billing to feature jobs.');
        }
        const limit = (sub.plan?.maxFeaturedJobs ?? 0) + (sub.extraFeaturedJobs ?? 0);
        const used = sub.featuredJobsUsed || 0;
        if (limit === 0) {
            throw new common_1.ForbiddenException('Featured Jobs are not included in your current subscription plan. Upgrade your plan in Billing to unlock Featured Job boosts.');
        }
        if (limit !== -1 && used >= limit) {
            throw new common_1.ForbiddenException(`Featured Job quota reached (${used}/${limit} used this billing cycle). Upgrade your plan or buy a Featured Job add-on pack in Billing.`);
        }
        sub.featuredJobsUsed = used + 1;
        await this.subRepo.save(sub);
    }
    async createJob(jobData, isSuperAdmin = false, authUser) {
        let postedByUserId = authUser?.id || jobData.postedByUserId;
        let poster = authUser || null;
        if (!poster && postedByUserId) {
            poster = await this.userRepo.findOne({ where: { id: postedByUserId } });
            if (!poster)
                postedByUserId = undefined;
        }
        let tenantId = authUser?.tenantId || jobData.tenantId || poster?.tenantId;
        if (!tenantId) {
            const firstTenant = await this.tenantRepo.findOne({ where: {}, order: { createdAt: 'DESC' } });
            if (firstTenant)
                tenantId = firstTenant.id;
        }
        if (!postedByUserId && tenantId) {
            const companyUser = await this.userRepo.findOne({ where: { tenantId } });
            if (companyUser) {
                postedByUserId = companyUser.id;
                poster = companyUser;
            }
        }
        if (!postedByUserId) {
            const anyUser = await this.userRepo.findOne({ where: {} });
            if (anyUser) {
                postedByUserId = anyUser.id;
                poster = anyUser;
            }
        }
        if (!isSuperAdmin && poster) {
            if (poster.role === 'COMPANY_ADMIN' || poster.role === 'RECRUITER') {
                if (!poster.isEmailVerified || !poster.isPhoneVerified) {
                    throw new common_1.ForbiddenException('Account verification is mandatory. Please verify both your company email and mobile number before posting jobs.');
                }
            }
        }
        const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
        let expiresAt;
        if (isSuperAdmin && jobData.expiresAt) {
            const parsed = new Date(jobData.expiresAt);
            expiresAt = isNaN(parsed.getTime()) ? new Date(Date.now() + THIRTY_DAYS_MS) : parsed;
        }
        else {
            expiresAt = new Date(Date.now() + THIRTY_DAYS_MS);
        }
        const wantFeatured = Boolean(jobData.isFeatured);
        if (wantFeatured) {
            await this.assertAndConsumeFeaturedJobQuota(tenantId || '', undefined, isSuperAdmin);
        }
        const slugBase = (jobData.title || 'job').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const slug = `${slugBase}-${Date.now().toString().slice(-4)}`;
        const rawSalaryMin = jobData.salaryMin !== undefined && jobData.salaryMin !== null && String(jobData.salaryMin).trim() !== ''
            ? Number(String(jobData.salaryMin).replace(/,/g, ''))
            : null;
        const rawSalaryMax = jobData.salaryMax !== undefined && jobData.salaryMax !== null && String(jobData.salaryMax).trim() !== ''
            ? Number(String(jobData.salaryMax).replace(/,/g, ''))
            : null;
        const newJob = this.jobRepo.create({
            tenantId: tenantId || 'tnt-techcorp',
            postedByUserId: postedByUserId,
            title: jobData.title || 'Untitled Role',
            slug: slug,
            description: jobData.description || 'Job description details.',
            category: jobData.category || 'Engineering',
            employmentType: normalizeEmploymentType(jobData.employmentType || jobData.jobType),
            experienceLevel: normalizeExperienceLevel(jobData.experienceLevel),
            salaryMin: rawSalaryMin !== null && Number.isFinite(rawSalaryMin) && rawSalaryMin > 0 ? rawSalaryMin : null,
            salaryMax: rawSalaryMax !== null && Number.isFinite(rawSalaryMax) && rawSalaryMax > 0 ? rawSalaryMax : null,
            currency: jobData.currency || 'INR',
            isSalaryVisible: jobData.isSalaryVisible ?? true,
            locationCountry: jobData.locationCountry || '',
            locationState: jobData.locationState || null,
            locationCity: jobData.locationCity || jobData.location || 'Remote',
            minExperience: jobData.minExperience ?? 0,
            maxExperience: jobData.maxExperience ?? 0,
            skills: Array.isArray(jobData.skills) ? jobData.skills : [],
            isRemote: jobData.isRemote ?? true,
            isFeatured: jobData.isFeatured ?? false,
            applyType: jobData.applyType || 'INTERNAL',
            applyUrl: jobData.applyUrl || '',
            status: job_posting_entity_1.JobStatus.PUBLISHED,
            expiresAt: expiresAt,
            screeningQuestions: jobData.screeningQuestions || [],
        });
        const saved = await this.jobRepo.save(newJob);
        await this.syncSubscriptionActiveJobs(saved.tenantId);
        return this.findOne(saved.id);
    }
    async repostJob(originalJobId, editedData, user) {
        const originalJob = await this.jobRepo.findOne({
            where: { id: originalJobId },
            relations: { tenant: true },
        });
        if (!originalJob) {
            throw new common_1.NotFoundException(`Original job posting with ID ${originalJobId} not found`);
        }
        const tenantId = user?.tenantId || originalJob.tenantId;
        if (user?.role !== 'SUPER_ADMIN') {
            const activeJobs = await this.getActiveJobsCountForTenant(tenantId);
            const planMaxJobs = await this.getPlanJobLimitForTenant(tenantId);
            const slotsOccupied = originalJob.status === job_posting_entity_1.JobStatus.PUBLISHED ? activeJobs - 1 : activeJobs;
            if (slotsOccupied + 1 > planMaxJobs) {
                throw new common_1.ForbiddenException(`Job posting quota exceeded! Your plan limit is ${planMaxJobs} active jobs. Upgrade your company subscription to repost.`);
            }
        }
        const wantFeatured = editedData.isFeatured !== undefined ? Boolean(editedData.isFeatured) : false;
        if (wantFeatured) {
            await this.assertAndConsumeFeaturedJobQuota(tenantId, originalJob.status === job_posting_entity_1.JobStatus.PUBLISHED ? originalJob.id : undefined, user?.role === 'SUPER_ADMIN');
        }
        if (originalJob.status === job_posting_entity_1.JobStatus.PUBLISHED) {
            originalJob.status = job_posting_entity_1.JobStatus.ARCHIVED;
            await this.jobRepo.save(originalJob);
        }
        const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
        const expiresAt = new Date(Date.now() + THIRTY_DAYS_MS);
        const title = editedData.title?.trim() || originalJob.title;
        const slugBase = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        const slug = `${slugBase}-${Date.now().toString().slice(-6)}`;
        const newJob = this.jobRepo.create({
            tenantId: tenantId,
            postedByUserId: user?.id || originalJob.postedByUserId,
            title: title,
            slug: slug,
            description: editedData.description !== undefined ? editedData.description : originalJob.description,
            category: editedData.category || originalJob.category,
            employmentType: normalizeEmploymentType(editedData.employmentType || editedData.jobType || originalJob.employmentType),
            experienceLevel: normalizeExperienceLevel(editedData.experienceLevel || originalJob.experienceLevel),
            salaryMin: editedData.salaryMin !== undefined ? editedData.salaryMin : originalJob.salaryMin,
            salaryMax: editedData.salaryMax !== undefined ? editedData.salaryMax : originalJob.salaryMax,
            currency: editedData.currency || originalJob.currency,
            isSalaryVisible: editedData.isSalaryVisible !== undefined ? editedData.isSalaryVisible : originalJob.isSalaryVisible,
            locationCountry: editedData.locationCountry || originalJob.locationCountry,
            locationState: editedData.locationState !== undefined ? editedData.locationState : originalJob.locationState,
            locationCity: editedData.locationCity || editedData.location || originalJob.locationCity,
            minExperience: editedData.minExperience !== undefined ? editedData.minExperience : originalJob.minExperience,
            maxExperience: editedData.maxExperience !== undefined ? editedData.maxExperience : originalJob.maxExperience,
            skills: editedData.skills || originalJob.skills || [],
            isRemote: editedData.isRemote !== undefined ? editedData.isRemote : originalJob.isRemote,
            isFeatured: editedData.isFeatured !== undefined ? editedData.isFeatured : false,
            applyType: editedData.applyType || originalJob.applyType,
            applyUrl: editedData.applyUrl !== undefined ? editedData.applyUrl : originalJob.applyUrl,
            screeningQuestions: editedData.screeningQuestions || originalJob.screeningQuestions || [],
            status: job_posting_entity_1.JobStatus.PUBLISHED,
            expiresAt: expiresAt,
            viewsCount: 0,
            applicationsCount: 0,
        });
        const saved = await this.jobRepo.save(newJob);
        await this.syncSubscriptionActiveJobs(saved.tenantId);
        return this.findOne(saved.id);
    }
    async updateJob(id, updateData, isSuperAdmin = false) {
        const job = await this.jobRepo.findOne({ where: { id } });
        if (!job) {
            throw new common_1.NotFoundException(`Job ${id} not found`);
        }
        if (updateData.title) {
            job.title = updateData.title;
            job.slug = updateData.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        }
        if (updateData.description !== undefined)
            job.description = updateData.description;
        if (updateData.category !== undefined)
            job.category = updateData.category;
        if (updateData.employmentType !== undefined) {
            job.employmentType = normalizeEmploymentType(updateData.employmentType || updateData.jobType);
        }
        if (updateData.experienceLevel !== undefined) {
            job.experienceLevel = normalizeExperienceLevel(updateData.experienceLevel);
        }
        if (updateData.salaryMin !== undefined) {
            job.salaryMin = Number(String(updateData.salaryMin).replace(/,/g, '')) || 0;
        }
        if (updateData.salaryMax !== undefined) {
            job.salaryMax = Number(String(updateData.salaryMax).replace(/,/g, '')) || 0;
        }
        if (updateData.currency !== undefined)
            job.currency = updateData.currency;
        if (updateData.isSalaryVisible !== undefined)
            job.isSalaryVisible = updateData.isSalaryVisible;
        if (updateData.location !== undefined)
            job.locationCity = updateData.location;
        if (updateData.locationCity !== undefined)
            job.locationCity = updateData.locationCity;
        if (updateData.locationState !== undefined)
            job.locationState = updateData.locationState;
        if (updateData.locationCountry !== undefined)
            job.locationCountry = updateData.locationCountry;
        if (updateData.minExperience !== undefined)
            job.minExperience = updateData.minExperience;
        if (updateData.maxExperience !== undefined)
            job.maxExperience = updateData.maxExperience;
        if (updateData.skills !== undefined)
            job.skills = updateData.skills;
        if (updateData.isRemote !== undefined)
            job.isRemote = updateData.isRemote;
        if (updateData.isFeatured !== undefined) {
            const nextFeatured = Boolean(updateData.isFeatured);
            if (nextFeatured && !job.isFeatured) {
                if (job.status !== job_posting_entity_1.JobStatus.PUBLISHED) {
                    throw new common_1.BadRequestException('Only active published jobs can be marked as Featured.');
                }
                await this.assertAndConsumeFeaturedJobQuota(job.tenantId, job.id, isSuperAdmin);
            }
            job.isFeatured = nextFeatured;
        }
        if (updateData.applyType !== undefined)
            job.applyType = updateData.applyType;
        if (updateData.applyUrl !== undefined)
            job.applyUrl = updateData.applyUrl;
        if (updateData.screeningQuestions !== undefined)
            job.screeningQuestions = updateData.screeningQuestions;
        if (isSuperAdmin && updateData.expiresAt !== undefined) {
            const newExp = new Date(updateData.expiresAt);
            if (!isNaN(newExp.getTime())) {
                job.expiresAt = newExp;
                if (newExp > new Date() && job.status === job_posting_entity_1.JobStatus.EXPIRED) {
                    job.status = job_posting_entity_1.JobStatus.PUBLISHED;
                }
                else if (newExp <= new Date() && job.status === job_posting_entity_1.JobStatus.PUBLISHED) {
                    job.status = job_posting_entity_1.JobStatus.EXPIRED;
                }
            }
        }
        await this.jobRepo.save(job);
        await this.syncSubscriptionActiveJobs(job.tenantId);
        return this.findOne(id);
    }
    async deleteJob(id) {
        const job = await this.jobRepo.findOne({ where: { id } });
        if (!job) {
            throw new common_1.NotFoundException(`Job ${id} not found`);
        }
        const tid = job.tenantId;
        await this.jobRepo.remove(job);
        await this.syncSubscriptionActiveJobs(tid);
        return { success: true };
    }
    async featureJob(id, authUser) {
        const job = await this.jobRepo.findOne({ where: { id } });
        if (!job) {
            throw new common_1.NotFoundException(`Job ${id} not found`);
        }
        if (job.isFeatured) {
            return this.findOne(id);
        }
        if (job.status !== job_posting_entity_1.JobStatus.PUBLISHED || (job.expiresAt && new Date(job.expiresAt) <= new Date())) {
            throw new common_1.BadRequestException('Only active published jobs can be promoted to Featured.');
        }
        const isSuperAdmin = authUser?.role === 'SUPER_ADMIN';
        await this.assertAndConsumeFeaturedJobQuota(job.tenantId, job.id, isSuperAdmin);
        job.isFeatured = true;
        await this.jobRepo.save(job);
        await this.syncSubscriptionActiveJobs(job.tenantId);
        return this.findOne(id);
    }
    async unfeatureJob(id) {
        const job = await this.jobRepo.findOne({ where: { id } });
        if (!job) {
            throw new common_1.NotFoundException(`Job ${id} not found`);
        }
        job.isFeatured = false;
        await this.jobRepo.save(job);
        return this.findOne(id);
    }
    mapToDto(job) {
        const isExpired = job.status === job_posting_entity_1.JobStatus.EXPIRED || (job.expiresAt ? new Date(job.expiresAt) <= new Date() : false);
        return {
            id: job.id,
            tenantId: job.tenantId,
            title: job.title,
            companyName: job.tenant ? job.tenant.name : 'TechCorp Global',
            companyLogoUrl: (job.tenant && job.tenant.logoUrl) ? job.tenant.logoUrl : 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&q=80&w=120',
            isConsultancy: false,
            location: job.locationCity || 'Remote',
            locationCountry: job.locationCountry || 'India',
            locationState: job.locationState || undefined,
            locationCity: job.locationCity || 'Remote',
            isRemote: job.isRemote,
            employmentType: job.employmentType || 'Full-time',
            salaryMin: job.salaryMin ? Number(job.salaryMin) : undefined,
            salaryMax: job.salaryMax ? Number(job.salaryMax) : undefined,
            currency: job.currency || 'INR',
            isSalaryVisible: job.isSalaryVisible,
            category: job.category,
            experienceLevel: job.experienceLevel || 'Mid',
            minExperience: job.minExperience ?? 0,
            maxExperience: job.maxExperience ?? 5,
            skills: job.skills || [],
            description: job.description,
            isFeatured: job.isFeatured,
            applyType: job.applyType || 'INTERNAL',
            applyUrl: job.applyUrl || undefined,
            screeningQuestions: job.screeningQuestions,
            status: isExpired ? job_posting_entity_1.JobStatus.EXPIRED : job.status,
            expiresAt: job.expiresAt ? job.expiresAt.toISOString() : undefined,
            isExpired: isExpired,
            createdAt: job.createdAt ? job.createdAt.toISOString() : new Date().toISOString(),
        };
    }
};
exports.JobsService = JobsService;
exports.JobsService = JobsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(job_posting_entity_1.JobPosting)),
    __param(1, (0, typeorm_1.InjectRepository)(tenant_entity_1.Tenant)),
    __param(2, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __param(3, (0, typeorm_1.InjectRepository)(tenant_subscription_entity_1.TenantSubscription)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository])
], JobsService);
//# sourceMappingURL=jobs.service.js.map