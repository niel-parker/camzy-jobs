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
exports.SubscriptionsService = exports.DEFAULT_ADDON_PACKS = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const subscription_plan_entity_1 = require("./entities/subscription-plan.entity");
const tenant_subscription_entity_1 = require("./entities/tenant-subscription.entity");
const billing_transaction_entity_1 = require("./entities/billing-transaction.entity");
const candidate_profile_unlock_entity_1 = require("./entities/candidate-profile-unlock.entity");
const tenant_entity_1 = require("../tenants/entities/tenant.entity");
const job_posting_entity_1 = require("../jobs/entities/job-posting.entity");
const user_entity_1 = require("../users/entities/user.entity");
const subscription_helpers_1 = require("./subscription-helpers");
exports.DEFAULT_ADDON_PACKS = [
    {
        code: 'RESUME_50',
        name: '+50 Resume Downloads',
        priceMonthly: 29,
        maxActiveJobs: 0,
        maxResumeDownloads: 50,
        maxTeamSeats: 0,
        maxCandidateInvites: 0,
        maxFeaturedJobs: 0,
        features: ['+50 Candidate Resume Downloads', 'Instant Quota Credit'],
        planType: 'ADDON',
    },
    {
        code: 'RESUME_150',
        name: '+150 Resume Downloads',
        priceMonthly: 69,
        maxActiveJobs: 0,
        maxResumeDownloads: 150,
        maxTeamSeats: 0,
        maxCandidateInvites: 0,
        maxFeaturedJobs: 0,
        features: ['+150 Candidate Resume Downloads', 'Save 20% Bulk Pack'],
        planType: 'ADDON',
    },
    {
        code: 'JOBS_5',
        name: '+5 Job Posting Slots',
        priceMonthly: 49,
        maxActiveJobs: 5,
        maxResumeDownloads: 0,
        maxTeamSeats: 0,
        maxCandidateInvites: 0,
        maxFeaturedJobs: 0,
        features: ['+5 Active Job Postings', 'Valid for Active Billing Cycle'],
        planType: 'ADDON',
    },
    {
        code: 'SEATS_2',
        name: '+2 Team Seats Add-on',
        priceMonthly: 39,
        maxActiveJobs: 0,
        maxResumeDownloads: 0,
        maxTeamSeats: 2,
        maxCandidateInvites: 0,
        maxFeaturedJobs: 0,
        features: ['+2 Recruiter Team Seats', 'Role-Based Team Access'],
        planType: 'ADDON',
    },
    {
        code: 'INVITES_100',
        name: '+100 Candidate Email Invites',
        priceMonthly: 35,
        maxActiveJobs: 0,
        maxResumeDownloads: 0,
        maxTeamSeats: 0,
        maxCandidateInvites: 100,
        maxFeaturedJobs: 0,
        features: ['+100 Candidate Email Invites', 'Instant Quota Credit'],
        planType: 'ADDON',
    },
    {
        code: 'FEATURED_2',
        name: '+2 Featured Job Boosts',
        priceMonthly: 49,
        maxActiveJobs: 0,
        maxResumeDownloads: 0,
        maxTeamSeats: 0,
        maxCandidateInvites: 0,
        maxFeaturedJobs: 2,
        features: ['+2 Featured Job Boost Credits', 'Max 1 Featured Job Live at a Time'],
        planType: 'ADDON',
    },
];
let SubscriptionsService = class SubscriptionsService {
    constructor(planRepo, subRepo, txnRepo, unlockRepo, tenantRepo, jobRepo, userRepo) {
        this.planRepo = planRepo;
        this.subRepo = subRepo;
        this.txnRepo = txnRepo;
        this.unlockRepo = unlockRepo;
        this.tenantRepo = tenantRepo;
        this.jobRepo = jobRepo;
        this.userRepo = userRepo;
        this.PROFILE_UNLOCK_DAYS = 30;
    }
    async findAllPlans() {
        const all = await this.planRepo.find({
            where: { isActive: true },
            order: { priceMonthly: 'ASC' },
        });
        return all.filter((p) => (p.planType || 'PLAN') !== 'ADDON');
    }
    async findAllAddons() {
        const all = await this.planRepo.find({
            where: { isActive: true },
            order: { priceMonthly: 'ASC' },
        });
        const addons = all.filter((p) => p.planType === 'ADDON');
        if (addons.length > 0)
            return addons;
        const created = [];
        for (const def of exports.DEFAULT_ADDON_PACKS) {
            const existingByCode = await this.planRepo.findOne({ where: { code: def.code } });
            if (!existingByCode) {
                const entity = this.planRepo.create({
                    name: def.name,
                    code: def.code,
                    planType: 'ADDON',
                    priceMonthly: def.priceMonthly,
                    priceYearly: def.priceMonthly,
                    maxActiveJobs: def.maxActiveJobs,
                    maxResumeDownloads: def.maxResumeDownloads,
                    maxTeamSeats: def.maxTeamSeats,
                    maxCandidateInvites: def.maxCandidateInvites || 0,
                    maxFeaturedJobs: def.maxFeaturedJobs || 0,
                    isActive: true,
                    features: def.features,
                });
                created.push(await this.planRepo.save(entity));
            }
            else {
                existingByCode.planType = 'ADDON';
                created.push(await this.planRepo.save(existingByCode));
            }
        }
        return created;
    }
    async resolveAddonPack(addonIdentifier) {
        const clean = (addonIdentifier || '').trim();
        const addons = await this.findAllAddons();
        const match = addons.find((a) => a.id === clean || (a.code || '').toUpperCase() === clean.toUpperCase());
        if (match) {
            return {
                id: match.id,
                code: match.code,
                name: match.name,
                priceMonthly: Number(match.priceMonthly),
                maxActiveJobs: Number(match.maxActiveJobs || 0),
                maxResumeDownloads: Number(match.maxResumeDownloads || 0),
                maxTeamSeats: Number(match.maxTeamSeats || 0),
                maxCandidateInvites: Number(match.maxCandidateInvites || 0),
                maxFeaturedJobs: Number(match.maxFeaturedJobs || 0),
                features: match.features || [],
                planType: 'ADDON',
            };
        }
        const fallback = exports.DEFAULT_ADDON_PACKS.find((d) => d.code === clean.toUpperCase());
        if (fallback) {
            return { id: fallback.code, ...fallback };
        }
        throw new common_1.BadRequestException(`Invalid add-on package: ${addonIdentifier}`);
    }
    async resolveTenant(tenantIdOrSlug) {
        if (tenantIdOrSlug && tenantIdOrSlug !== 'undefined' && tenantIdOrSlug !== 'null') {
            const byId = await this.tenantRepo.findOne({ where: { id: tenantIdOrSlug } });
            if (byId)
                return byId;
            const bySlug = await this.tenantRepo.findOne({ where: { slug: tenantIdOrSlug } });
            if (bySlug)
                return bySlug;
            const byName = await this.tenantRepo.createQueryBuilder('t')
                .where('LOWER(t.name) LIKE LOWER(:name)', { name: `%${tenantIdOrSlug}%` })
                .getOne();
            if (byName)
                return byName;
        }
        const defaultTenant = await this.tenantRepo.findOne({ where: { slug: 'techcorp-global' } });
        if (defaultTenant)
            return defaultTenant;
        const firstTenant = await this.tenantRepo.findOne({ where: {} });
        if (!firstTenant)
            throw new common_1.NotFoundException('No tenants found in system');
        return firstTenant;
    }
    async getCurrentSubscription(tenantIdOrSlug) {
        const tenant = await this.resolveTenant(tenantIdOrSlug);
        let sub = await this.subRepo.findOne({
            where: { tenantId: tenant.id },
            relations: { plan: true },
        });
        if (sub && !sub.plan) {
            let resolvedPlan = await this.planRepo.findOne({
                where: [{ id: sub.planId }, { code: sub.planId }],
            });
            if (!resolvedPlan) {
                resolvedPlan = await (0, subscription_helpers_1.resolveDefaultTrialPlan)(this.planRepo);
            }
            if (resolvedPlan) {
                sub.planId = resolvedPlan.id;
                sub.plan = resolvedPlan;
                await this.subRepo.save(sub);
            }
        }
        if (!sub) {
            let plan = await (0, subscription_helpers_1.resolveDefaultTrialPlan)(this.planRepo);
            if (!plan) {
                plan = await this.planRepo.save({
                    name: 'Trial',
                    code: 'TRIAL',
                    planType: 'PLAN',
                    priceMonthly: 0,
                    priceYearly: 0,
                    maxActiveJobs: 2,
                    maxResumeDownloads: 10,
                    maxFeaturedJobs: 0,
                    maxTeamSeats: 1,
                    maxCandidateInvites: 5,
                    isActive: true,
                    features: ['2 Active Job Postings', 'Standard ATS Kanban', 'Candidate Search'],
                });
            }
            const now = new Date();
            const monthLater = new Date(now.getTime() + 30 * 86400000);
            sub = await this.subRepo.save({
                tenantId: tenant.id,
                planId: plan.id,
                status: tenant_subscription_entity_1.SubscriptionStatus.ACTIVE,
                activeJobsUsed: 0,
                resumeDownloadsUsed: 0,
                featuredJobsUsed: 0,
                candidateInvitesUsed: 0,
                extraActiveJobs: 0,
                extraResumeDownloads: 0,
                extraTeamSeats: 0,
                extraCandidateInvites: 0,
                extraFeaturedJobs: 0,
                currentPeriodStart: now,
                currentPeriodEnd: monthLater,
            });
            sub.plan = plan;
        }
        const liveActiveJobs = await this.jobRepo.count({
            where: { tenantId: tenant.id, status: job_posting_entity_1.JobStatus.PUBLISHED },
        });
        const liveTeamSeats = await this.userRepo.count({
            where: { tenantId: tenant.id },
        });
        if (sub.activeJobsUsed !== liveActiveJobs) {
            sub.activeJobsUsed = liveActiveJobs;
            await this.subRepo.save(sub);
        }
        const now = new Date();
        const isTrial = (0, subscription_helpers_1.isTrialOrFreePlan)(sub.plan);
        const isExpired = !isTrial && sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) < now;
        if (isExpired && sub.status !== tenant_subscription_entity_1.SubscriptionStatus.EXPIRED) {
            sub.status = tenant_subscription_entity_1.SubscriptionStatus.EXPIRED;
            await this.subRepo.save(sub);
        }
        const daysRemaining = sub.currentPeriodEnd
            ? Math.ceil((new Date(sub.currentPeriodEnd).getTime() - now.getTime()) / 86400000)
            : 30;
        const liveActiveFeaturedJobs = await this.jobRepo.count({
            where: { tenantId: tenant.id, status: job_posting_entity_1.JobStatus.PUBLISHED, isFeatured: true },
        });
        const plan = sub.plan;
        const totalJobsLimit = (plan.maxActiveJobs || 0) + (sub.extraActiveJobs || 0);
        const totalResumesLimit = plan.maxResumeDownloads === -1 ? -1 : (plan.maxResumeDownloads || 0) + (sub.extraResumeDownloads || 0);
        const totalSeatsLimit = (plan.maxTeamSeats || 0) + (sub.extraTeamSeats || 0);
        const totalInvitesLimit = (plan.maxCandidateInvites || 0) + (sub.extraCandidateInvites || 0);
        const totalFeaturedLimit = (plan.maxFeaturedJobs || 0) + (sub.extraFeaturedJobs || 0);
        const invitesUsed = sub.candidateInvitesUsed || 0;
        const featuredUsed = sub.featuredJobsUsed || 0;
        const activeUnlocks = await this.unlockRepo.find({
            where: {
                tenantId: tenant.id,
                expiresAt: (0, typeorm_2.MoreThan)(now),
            },
            order: { unlockedAt: 'DESC' },
        });
        return {
            id: sub.id,
            tenantId: tenant.id,
            tenantName: tenant.name,
            status: sub.status,
            isTrial,
            isExpired: Boolean(isExpired),
            daysRemaining: Math.max(0, daysRemaining),
            isNearExpiry: !isExpired && daysRemaining <= 5 && !isTrial,
            currentPeriodStart: sub.currentPeriodStart,
            currentPeriodEnd: sub.currentPeriodEnd,
            unlockedCandidates: activeUnlocks.map((u) => ({
                candidateId: u.candidateId,
                unlockedAt: u.unlockedAt,
                expiresAt: u.expiresAt,
            })),
            plan: {
                id: plan.id,
                name: plan.name,
                code: plan.code,
                priceMonthly: Number(plan.priceMonthly),
                priceYearly: Number(plan.priceYearly),
                maxActiveJobs: totalJobsLimit,
                maxResumeDownloads: totalResumesLimit,
                maxTeamSeats: totalSeatsLimit,
                maxCandidateInvites: totalInvitesLimit,
                maxFeaturedJobs: totalFeaturedLimit,
                features: plan.features,
            },
            quotas: {
                activeJobs: {
                    used: liveActiveJobs,
                    limit: totalJobsLimit,
                    remaining: Math.max(0, totalJobsLimit - liveActiveJobs),
                    percentUsed: totalJobsLimit > 0 ? Math.min(100, Math.round((liveActiveJobs / totalJobsLimit) * 100)) : 0,
                },
                resumeDownloads: {
                    used: sub.resumeDownloadsUsed,
                    limit: totalResumesLimit,
                    remaining: totalResumesLimit === -1 ? 999 : Math.max(0, totalResumesLimit - sub.resumeDownloadsUsed),
                    percentUsed: totalResumesLimit > 0 ? Math.min(100, Math.round((sub.resumeDownloadsUsed / totalResumesLimit) * 100)) : 0,
                },
                teamSeats: {
                    used: Math.max(1, liveTeamSeats),
                    limit: totalSeatsLimit,
                    remaining: Math.max(0, totalSeatsLimit - Math.max(1, liveTeamSeats)),
                    percentUsed: totalSeatsLimit > 0 ? Math.min(100, Math.round((Math.max(1, liveTeamSeats) / totalSeatsLimit) * 100)) : 0,
                },
                candidateInvites: {
                    used: invitesUsed,
                    limit: totalInvitesLimit,
                    remaining: Math.max(0, totalInvitesLimit - invitesUsed),
                    percentUsed: totalInvitesLimit > 0 ? Math.min(100, Math.round((invitesUsed / totalInvitesLimit) * 100)) : 0,
                },
                featuredJobs: {
                    used: featuredUsed,
                    limit: totalFeaturedLimit,
                    remaining: totalFeaturedLimit === -1 ? 999 : Math.max(0, totalFeaturedLimit - featuredUsed),
                    activeConcurrentCount: liveActiveFeaturedJobs,
                    maxConcurrentAllowed: 1,
                    percentUsed: totalFeaturedLimit > 0 ? Math.min(100, Math.round((featuredUsed / totalFeaturedLimit) * 100)) : 0,
                },
            },
        };
    }
    async getTransactions(tenantIdOrSlug) {
        if (tenantIdOrSlug && tenantIdOrSlug !== 'all') {
            const tenant = await this.resolveTenant(tenantIdOrSlug);
            return await this.txnRepo.find({
                where: { tenantId: tenant.id },
                order: { createdAt: 'DESC' },
            });
        }
        return await this.txnRepo.find({
            order: { createdAt: 'DESC' },
        });
    }
    async ensureTenantSubscription(tenantIdOrSlug) {
        const tenant = await this.resolveTenant(tenantIdOrSlug);
        let sub = await this.subRepo.findOne({
            where: { tenantId: tenant.id },
            relations: { plan: true },
        });
        if (sub && !sub.plan) {
            let resolvedPlan = await this.planRepo.findOne({
                where: [{ id: sub.planId }, { code: sub.planId }],
            });
            if (!resolvedPlan) {
                resolvedPlan = await (0, subscription_helpers_1.resolveDefaultTrialPlan)(this.planRepo);
            }
            if (resolvedPlan) {
                sub.planId = resolvedPlan.id;
                sub.plan = resolvedPlan;
                await this.subRepo.save(sub);
            }
        }
        if (!sub) {
            await this.getCurrentSubscription(tenant.id);
            sub = await this.subRepo.findOne({
                where: { tenantId: tenant.id },
                relations: { plan: true },
            });
        }
        return { tenant, sub };
    }
    async getUnlockedCandidates(tenantIdOrSlug) {
        const tenant = await this.resolveTenant(tenantIdOrSlug);
        const now = new Date();
        const unlocks = await this.unlockRepo.find({
            where: {
                tenantId: tenant.id,
                expiresAt: (0, typeorm_2.MoreThan)(now),
            },
            order: { unlockedAt: 'DESC' },
        });
        return unlocks.map((u) => ({
            candidateId: u.candidateId,
            unlockedAt: u.unlockedAt,
            expiresAt: u.expiresAt,
            actionType: u.actionType,
            daysRemaining: Math.min(this.PROFILE_UNLOCK_DAYS, Math.max(1, Math.ceil((new Date(u.expiresAt).getTime() - now.getTime()) / 86400000))),
        }));
    }
    async trackResumeDownload(tenantIdOrSlug, candidateId, unlockedByUserId, actionType) {
        const { tenant, sub } = await this.ensureTenantSubscription(tenantIdOrSlug);
        const cleanCandidateId = candidateId?.trim() || '';
        const now = new Date();
        return await this.subRepo.manager.transaction(async (em) => {
            const lockedSub = sub
                ? await em.findOne(tenant_subscription_entity_1.TenantSubscription, {
                    where: { id: sub.id },
                    lock: { mode: 'pessimistic_write' },
                })
                : null;
            const plan = sub?.plan ||
                (lockedSub?.planId
                    ? await em.findOne(subscription_plan_entity_1.SubscriptionPlan, { where: { id: lockedSub.planId } })
                    : null);
            const isUnlimited = plan?.maxResumeDownloads === -1;
            const limit = isUnlimited
                ? -1
                : (plan?.maxResumeDownloads || 0) + (lockedSub?.extraResumeDownloads || 0);
            const currentUsed = lockedSub?.resumeDownloadsUsed || 0;
            const remainingFor = (usedVal) => (isUnlimited ? 999 : Math.max(0, limit - usedVal));
            let existingUnlock = null;
            if (cleanCandidateId) {
                existingUnlock = await em.findOne(candidate_profile_unlock_entity_1.CandidateProfileUnlock, {
                    where: { tenantId: tenant.id, candidateId: cleanCandidateId },
                });
                if (existingUnlock &&
                    existingUnlock.expiresAt &&
                    new Date(existingUnlock.expiresAt).getTime() > now.getTime()) {
                    const daysRemaining = Math.min(this.PROFILE_UNLOCK_DAYS, Math.max(1, Math.ceil((new Date(existingUnlock.expiresAt).getTime() - now.getTime()) / 86400000)));
                    return {
                        success: true,
                        quotaExceeded: false,
                        alreadyUnlocked: true,
                        deducted: false,
                        candidateId: cleanCandidateId,
                        unlockedAt: existingUnlock.unlockedAt,
                        expiresAt: existingUnlock.expiresAt,
                        daysRemaining,
                        unlockedDays: this.PROFILE_UNLOCK_DAYS,
                        used: currentUsed,
                        limit,
                        remaining: remainingFor(currentUsed),
                        message: `Candidate profile already unlocked (${daysRemaining} day(s) remaining in 30-day access). No additional credit deducted.`,
                    };
                }
            }
            if (!isUnlimited && currentUsed >= limit) {
                return {
                    success: false,
                    quotaExceeded: true,
                    alreadyUnlocked: false,
                    deducted: false,
                    used: currentUsed,
                    limit,
                    remaining: 0,
                    message: `Resume DB download quota limit reached (${currentUsed}/${limit}). Please upgrade your plan or top up quota in Billing.`,
                };
            }
            const nextUsed = currentUsed + 1;
            if (lockedSub) {
                lockedSub.resumeDownloadsUsed = nextUsed;
                await em.save(tenant_subscription_entity_1.TenantSubscription, lockedSub);
            }
            const expiresAt = new Date(now.getTime() + this.PROFILE_UNLOCK_DAYS * 86400000);
            if (cleanCandidateId) {
                if (existingUnlock) {
                    existingUnlock.unlockedAt = now;
                    existingUnlock.expiresAt = expiresAt;
                    if (actionType)
                        existingUnlock.actionType = actionType;
                    if (unlockedByUserId)
                        existingUnlock.unlockedByUserId = unlockedByUserId;
                    await em.save(candidate_profile_unlock_entity_1.CandidateProfileUnlock, existingUnlock);
                }
                else {
                    const created = em.create(candidate_profile_unlock_entity_1.CandidateProfileUnlock, {
                        tenantId: tenant.id,
                        candidateId: cleanCandidateId,
                        unlockedByUserId: unlockedByUserId || null,
                        actionType: actionType || null,
                        unlockedAt: now,
                        expiresAt,
                    });
                    await em.save(candidate_profile_unlock_entity_1.CandidateProfileUnlock, created);
                }
            }
            return {
                success: true,
                quotaExceeded: false,
                alreadyUnlocked: false,
                deducted: true,
                candidateId: cleanCandidateId || undefined,
                unlockedAt: now,
                expiresAt,
                daysRemaining: this.PROFILE_UNLOCK_DAYS,
                unlockedDays: this.PROFILE_UNLOCK_DAYS,
                used: nextUsed,
                limit,
                remaining: remainingFor(nextUsed),
                message: 'Resume DB credit deducted (-1). Profile unlocked for 30 days (View Contact, Profile & Resume).',
            };
        });
    }
    async checkCandidateInviteQuota(tenantIdOrSlug, requestedCount = 1) {
        const { tenant, sub } = await this.ensureTenantSubscription(tenantIdOrSlug);
        const limit = (sub?.plan?.maxCandidateInvites || 0) + (sub?.extraCandidateInvites || 0);
        const used = sub?.candidateInvitesUsed || 0;
        const remaining = Math.max(0, limit - used);
        const count = Math.max(1, requestedCount);
        return {
            allowed: used + count <= limit,
            tenantId: tenant.id,
            used,
            limit,
            remaining,
            requestedCount: count,
        };
    }
    async recordCandidateInvitesUsed(tenantIdOrSlug, sentCount = 0) {
        const { tenant, sub } = await this.ensureTenantSubscription(tenantIdOrSlug);
        const limit = (sub?.plan?.maxCandidateInvites || 0) + (sub?.extraCandidateInvites || 0);
        const currentUsed = sub?.candidateInvitesUsed || 0;
        const nextUsed = currentUsed + Math.max(0, sentCount);
        if (sub && sentCount > 0) {
            sub.candidateInvitesUsed = nextUsed;
            await this.subRepo.save(sub);
        }
        return {
            tenantId: tenant.id,
            used: nextUsed,
            limit,
            remaining: Math.max(0, limit - nextUsed),
        };
    }
    async upgradePlan(tenantIdOrSlug, planCodeOrId, billingCycle = 'monthly', paymentMethod = 'Online Card (•••• 4242)') {
        const tenant = await this.resolveTenant(tenantIdOrSlug);
        let plan = await this.planRepo.findOne({ where: { code: planCodeOrId } });
        if (!plan) {
            plan = await this.planRepo.findOne({ where: { id: planCodeOrId } });
        }
        if (!plan)
            throw new common_1.NotFoundException(`Subscription plan ${planCodeOrId} not found`);
        let sub = await this.subRepo.findOne({ where: { tenantId: tenant.id } });
        const now = new Date();
        const periodEnd = new Date(now.getTime() + (billingCycle === 'yearly' ? 365 : 30) * 86400000);
        if (sub) {
            sub.planId = plan.id;
            sub.status = tenant_subscription_entity_1.SubscriptionStatus.ACTIVE;
            sub.currentPeriodStart = now;
            sub.currentPeriodEnd = periodEnd;
            sub.resumeDownloadsUsed = 0;
            sub.featuredJobsUsed = 0;
            sub.candidateInvitesUsed = 0;
            sub.extraActiveJobs = 0;
            sub.extraResumeDownloads = 0;
            sub.extraTeamSeats = 0;
            sub.extraCandidateInvites = 0;
            sub.extraFeaturedJobs = 0;
            await this.subRepo.save(sub);
        }
        else {
            sub = await this.subRepo.save({
                tenantId: tenant.id,
                planId: plan.id,
                status: tenant_subscription_entity_1.SubscriptionStatus.ACTIVE,
                activeJobsUsed: 0,
                resumeDownloadsUsed: 0,
                featuredJobsUsed: 0,
                candidateInvitesUsed: 0,
                extraActiveJobs: 0,
                extraResumeDownloads: 0,
                extraTeamSeats: 0,
                extraCandidateInvites: 0,
                extraFeaturedJobs: 0,
                currentPeriodStart: now,
                currentPeriodEnd: periodEnd,
            });
        }
        const price = billingCycle === 'yearly' ? Number(plan.priceYearly) * 12 : Number(plan.priceMonthly);
        const invoiceNum = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const txn = await this.txnRepo.save({
            invoiceNumber: invoiceNum,
            tenantId: tenant.id,
            tenantName: tenant.name,
            description: `${plan.name} (${billingCycle === 'yearly' ? 'Annual Billing' : 'Monthly Billing'})`,
            amount: price,
            currency: 'INR',
            type: billing_transaction_entity_1.TransactionType.SUBSCRIPTION,
            status: billing_transaction_entity_1.TransactionStatus.PAID,
            paymentMethod: paymentMethod || 'Online Card (•••• 4242)',
            planCode: plan.code,
            quotaDetails: {
                activeJobs: plan.maxActiveJobs,
                resumeDownloads: plan.maxResumeDownloads,
                teamSeats: plan.maxTeamSeats,
                candidateInvites: plan.maxCandidateInvites || 0,
                featuredJobs: plan.maxFeaturedJobs || 0,
            },
            periodStart: now,
            periodEnd,
        });
        return {
            success: true,
            message: `Successfully upgraded to ${plan.name}`,
            subscription: await this.getCurrentSubscription(tenant.id),
            transaction: txn,
        };
    }
    async purchaseTopup(tenantIdOrSlug, topupType, paymentMethod = 'Online Card (•••• 4242)') {
        const tenant = await this.resolveTenant(tenantIdOrSlug);
        let sub = await this.subRepo.findOne({
            where: { tenantId: tenant.id },
            relations: { plan: true },
        });
        if (sub && !sub.plan) {
            let resolvedPlan = await this.planRepo.findOne({
                where: [{ id: sub.planId }, { code: sub.planId }],
            });
            if (!resolvedPlan) {
                resolvedPlan = await (0, subscription_helpers_1.resolveDefaultTrialPlan)(this.planRepo);
            }
            if (resolvedPlan) {
                sub.planId = resolvedPlan.id;
                sub.plan = resolvedPlan;
                await this.subRepo.save(sub);
            }
        }
        if (!sub) {
            await this.getCurrentSubscription(tenant.id);
            sub = await this.subRepo.findOne({
                where: { tenantId: tenant.id },
                relations: { plan: true },
            });
        }
        if (!sub || (0, subscription_helpers_1.isTrialOrFreePlan)(sub.plan)) {
            throw new common_1.ForbiddenException('Add-on packs are not available on the Trial plan. Please upgrade to a paid plan first.');
        }
        const addon = await this.resolveAddonPack(topupType);
        const amount = Number(addon.priceMonthly || 0);
        const description = addon.name;
        const type = addon.maxTeamSeats > 0 && addon.maxActiveJobs === 0 && addon.maxResumeDownloads === 0
            ? billing_transaction_entity_1.TransactionType.SEAT_ADDON
            : billing_transaction_entity_1.TransactionType.QUOTA_TOPUP;
        sub.extraActiveJobs = (sub.extraActiveJobs || 0) + (addon.maxActiveJobs || 0);
        sub.extraResumeDownloads = (sub.extraResumeDownloads || 0) + (addon.maxResumeDownloads || 0);
        sub.extraTeamSeats = (sub.extraTeamSeats || 0) + (addon.maxTeamSeats || 0);
        sub.extraCandidateInvites = (sub.extraCandidateInvites || 0) + (addon.maxCandidateInvites || 0);
        sub.extraFeaturedJobs = (sub.extraFeaturedJobs || 0) + (addon.maxFeaturedJobs || 0);
        await this.subRepo.save(sub);
        const quotaDetails = {
            activeJobs: addon.maxActiveJobs || 0,
            resumeDownloads: addon.maxResumeDownloads || 0,
            teamSeats: addon.maxTeamSeats || 0,
            candidateInvites: addon.maxCandidateInvites || 0,
            featuredJobs: addon.maxFeaturedJobs || 0,
        };
        const invoiceNum = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const txn = await this.txnRepo.save({
            invoiceNumber: invoiceNum,
            tenantId: tenant.id,
            tenantName: tenant.name,
            description,
            amount,
            currency: 'INR',
            type,
            status: billing_transaction_entity_1.TransactionStatus.PAID,
            paymentMethod: paymentMethod || 'Online Card (•••• 4242)',
            planCode: sub.plan?.code || addon.code,
            quotaDetails,
            periodStart: new Date(),
            periodEnd: new Date(Date.now() + 30 * 86400000),
        });
        return {
            success: true,
            message: `Successfully purchased ${description}`,
            transaction: txn,
            subscription: await this.getCurrentSubscription(tenant.id),
        };
    }
};
exports.SubscriptionsService = SubscriptionsService;
exports.SubscriptionsService = SubscriptionsService = __decorate([
    (0, common_1.Injectable)(),
    __param(0, (0, typeorm_1.InjectRepository)(subscription_plan_entity_1.SubscriptionPlan)),
    __param(1, (0, typeorm_1.InjectRepository)(tenant_subscription_entity_1.TenantSubscription)),
    __param(2, (0, typeorm_1.InjectRepository)(billing_transaction_entity_1.BillingTransaction)),
    __param(3, (0, typeorm_1.InjectRepository)(candidate_profile_unlock_entity_1.CandidateProfileUnlock)),
    __param(4, (0, typeorm_1.InjectRepository)(tenant_entity_1.Tenant)),
    __param(5, (0, typeorm_1.InjectRepository)(job_posting_entity_1.JobPosting)),
    __param(6, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __metadata("design:paramtypes", [typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository,
        typeorm_2.Repository])
], SubscriptionsService);
//# sourceMappingURL=subscriptions.service.js.map