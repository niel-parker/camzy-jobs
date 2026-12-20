import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { SubscriptionPlan, PlanCode } from './entities/subscription-plan.entity';
import { TenantSubscription, SubscriptionStatus } from './entities/tenant-subscription.entity';
import { BillingTransaction, TransactionType, TransactionStatus } from './entities/billing-transaction.entity';
import { CandidateProfileUnlock } from './entities/candidate-profile-unlock.entity';
import { Tenant } from '../tenants/entities/tenant.entity';
import { JobPosting, JobStatus } from '../jobs/entities/job-posting.entity';
import { User } from '../users/entities/user.entity';
import { isTrialOrFreePlan, resolveDefaultTrialPlan } from './subscription-helpers';

export interface AddonPackDefinition {
  id: string;
  code: string;
  name: string;
  priceMonthly: number;
  maxActiveJobs: number;
  maxResumeDownloads: number;
  maxTeamSeats: number;
  maxCandidateInvites: number;
  maxFeaturedJobs: number;
  features: string[];
  planType: 'ADDON';
}

export const DEFAULT_ADDON_PACKS: Omit<AddonPackDefinition, 'id'>[] = [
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

@Injectable()
export class SubscriptionsService {
  constructor(
    @InjectRepository(SubscriptionPlan)
    private readonly planRepo: Repository<SubscriptionPlan>,
    @InjectRepository(TenantSubscription)
    private readonly subRepo: Repository<TenantSubscription>,
    @InjectRepository(BillingTransaction)
    private readonly txnRepo: Repository<BillingTransaction>,
    @InjectRepository(CandidateProfileUnlock)
    private readonly unlockRepo: Repository<CandidateProfileUnlock>,
    @InjectRepository(Tenant)
    private readonly tenantRepo: Repository<Tenant>,
    @InjectRepository(JobPosting)
    private readonly jobRepo: Repository<JobPosting>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  private readonly PROFILE_UNLOCK_DAYS = 30;

  async findAllPlans(): Promise<SubscriptionPlan[]> {
    const all = await this.planRepo.find({
      where: { isActive: true },
      order: { priceMonthly: 'ASC' },
    });
    return all.filter((p) => (p.planType || 'PLAN') !== 'ADDON');
  }

  async findAllAddons(): Promise<SubscriptionPlan[]> {
    const all = await this.planRepo.find({
      where: { isActive: true },
      order: { priceMonthly: 'ASC' },
    });
    const addons = all.filter((p) => p.planType === 'ADDON');
    if (addons.length > 0) return addons;

    // Seed default add-on packs once if none exist yet so Super Admin can edit/delete them immediately
    const created: SubscriptionPlan[] = [];
    for (const def of DEFAULT_ADDON_PACKS) {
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
      } else {
        existingByCode.planType = 'ADDON';
        created.push(await this.planRepo.save(existingByCode));
      }
    }
    return created;
  }

  async resolveAddonPack(addonIdentifier: string): Promise<AddonPackDefinition> {
    const clean = (addonIdentifier || '').trim();
    const addons = await this.findAllAddons();
    const match = addons.find(
      (a) => a.id === clean || (a.code || '').toUpperCase() === clean.toUpperCase(),
    );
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

    const fallback = DEFAULT_ADDON_PACKS.find((d) => d.code === clean.toUpperCase());
    if (fallback) {
      return { id: fallback.code, ...fallback };
    }
    throw new BadRequestException(`Invalid add-on package: ${addonIdentifier}`);
  }

  // Resolve target tenant ID with fallback to TechCorp if not provided or slug used
  async resolveTenant(tenantIdOrSlug?: string): Promise<Tenant> {
    if (tenantIdOrSlug && tenantIdOrSlug !== 'undefined' && tenantIdOrSlug !== 'null') {
      const byId = await this.tenantRepo.findOne({ where: { id: tenantIdOrSlug } });
      if (byId) return byId;

      const bySlug = await this.tenantRepo.findOne({ where: { slug: tenantIdOrSlug } });
      if (bySlug) return bySlug;

      const byName = await this.tenantRepo.createQueryBuilder('t')
        .where('LOWER(t.name) LIKE LOWER(:name)', { name: `%${tenantIdOrSlug}%` })
        .getOne();
      if (byName) return byName;
    }

    // Default fallback to first active company tenant (TechCorp Global)
    const defaultTenant = await this.tenantRepo.findOne({ where: { slug: 'techcorp-global' } });
    if (defaultTenant) return defaultTenant;

    const firstTenant = await this.tenantRepo.findOne({ where: {} });
    if (!firstTenant) throw new NotFoundException('No tenants found in system');
    return firstTenant;
  }

  async getCurrentSubscription(tenantIdOrSlug?: string) {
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
        resolvedPlan = await resolveDefaultTrialPlan(this.planRepo);
      }
      if (resolvedPlan) {
        sub.planId = resolvedPlan.id;
        sub.plan = resolvedPlan;
        await this.subRepo.save(sub);
      }
    }

    if (!sub) {
      // Always default to Trial / Starter free plan (never Enterprise)
      let plan = await resolveDefaultTrialPlan(this.planRepo);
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
        status: SubscriptionStatus.ACTIVE,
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

    // Compute job post count in current billing period
    const jobCountQb = this.jobRepo.createQueryBuilder('job').where('job.tenantId = :tenantId', { tenantId: tenant.id });
    if (sub.currentPeriodStart) {
      jobCountQb.andWhere('job.createdAt >= :periodStart', { periodStart: sub.currentPeriodStart });
    }
    const liveActiveJobs = await jobCountQb.getCount();

    // Compute live team recruiter seats used
    const liveTeamSeats = await this.userRepo.count({
      where: { tenantId: tenant.id },
    });

    // Ensure activeJobsUsed is synced
    if (sub.activeJobsUsed !== liveActiveJobs) {
      sub.activeJobsUsed = liveActiveJobs;
      await this.subRepo.save(sub);
    }

    // Check expiry
    const now = new Date();
    const isTrial = isTrialOrFreePlan(sub.plan);
    const isExpired = !isTrial && sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) < now;
    if (isExpired && sub.status !== SubscriptionStatus.EXPIRED) {
      sub.status = SubscriptionStatus.EXPIRED;
      await this.subRepo.save(sub);
    }
    const daysRemaining = sub.currentPeriodEnd
      ? Math.ceil((new Date(sub.currentPeriodEnd).getTime() - now.getTime()) / 86400000)
      : 30;

    // Compute live active featured jobs count (concurrent active featured limit = 1)
    const liveActiveFeaturedJobs = await this.jobRepo.count({
      where: { tenantId: tenant.id, status: JobStatus.PUBLISHED, isFeatured: true },
    });

    const plan = sub.plan;
    const totalJobsLimit = (plan.maxActiveJobs || 0) + (sub.extraActiveJobs || 0);
    const totalResumesLimit =
      plan.maxResumeDownloads === -1 ? -1 : (plan.maxResumeDownloads || 0) + (sub.extraResumeDownloads || 0);
    const totalSeatsLimit = (plan.maxTeamSeats || 0) + (sub.extraTeamSeats || 0);
    const totalInvitesLimit = (plan.maxCandidateInvites || 0) + (sub.extraCandidateInvites || 0);
    const totalFeaturedLimit = (plan.maxFeaturedJobs || 0) + (sub.extraFeaturedJobs || 0);
    const invitesUsed = sub.candidateInvitesUsed || 0;
    const featuredUsed = sub.featuredJobsUsed || 0;

    const activeUnlocks = await this.unlockRepo.find({
      where: {
        tenantId: tenant.id,
        expiresAt: MoreThan(now),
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
          percentUsed:
            totalResumesLimit > 0 ? Math.min(100, Math.round((sub.resumeDownloadsUsed / totalResumesLimit) * 100)) : 0,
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
          percentUsed:
            totalFeaturedLimit > 0 ? Math.min(100, Math.round((featuredUsed / totalFeaturedLimit) * 100)) : 0,
        },
      },
    };
  }

  async getTransactions(tenantIdOrSlug?: string): Promise<BillingTransaction[]> {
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

  private async ensureTenantSubscription(tenantIdOrSlug?: string): Promise<{ tenant: Tenant; sub: TenantSubscription | null }> {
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
        resolvedPlan = await resolveDefaultTrialPlan(this.planRepo);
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

  async getUnlockedCandidates(tenantIdOrSlug?: string) {
    const tenant = await this.resolveTenant(tenantIdOrSlug);
    const now = new Date();
    const unlocks = await this.unlockRepo.find({
      where: {
        tenantId: tenant.id,
        expiresAt: MoreThan(now),
      },
      order: { unlockedAt: 'DESC' },
    });
    return unlocks.map((u) => ({
      candidateId: u.candidateId,
      unlockedAt: u.unlockedAt,
      expiresAt: u.expiresAt,
      actionType: u.actionType,
      daysRemaining: Math.min(
        this.PROFILE_UNLOCK_DAYS,
        Math.max(1, Math.ceil((new Date(u.expiresAt).getTime() - now.getTime()) / 86400000)),
      ),
    }));
  }

  async trackResumeDownload(
    tenantIdOrSlug?: string,
    candidateId?: string,
    unlockedByUserId?: string,
    actionType?: string,
  ) {
    const { tenant, sub } = await this.ensureTenantSubscription(tenantIdOrSlug);
    const cleanCandidateId = candidateId?.trim() || '';
    const now = new Date();

    return await this.subRepo.manager.transaction(async (em) => {
      const lockedSub = sub
        ? await em.findOne(TenantSubscription, {
            where: { id: sub.id },
            lock: { mode: 'pessimistic_write' },
          })
        : null;

      const plan =
        sub?.plan ||
        (lockedSub?.planId
          ? await em.findOne(SubscriptionPlan, { where: { id: lockedSub.planId } })
          : null);

      const isUnlimited = plan?.maxResumeDownloads === -1;
      const limit = isUnlimited
        ? -1
        : (plan?.maxResumeDownloads || 0) + (lockedSub?.extraResumeDownloads || 0);
      const currentUsed = lockedSub?.resumeDownloadsUsed || 0;
      const remainingFor = (usedVal: number) => (isUnlimited ? 999 : Math.max(0, limit - usedVal));

      let existingUnlock: CandidateProfileUnlock | null = null;
      if (cleanCandidateId) {
        existingUnlock = await em.findOne(CandidateProfileUnlock, {
          where: { tenantId: tenant.id, candidateId: cleanCandidateId },
        });
        if (
          existingUnlock &&
          existingUnlock.expiresAt &&
          new Date(existingUnlock.expiresAt).getTime() > now.getTime()
        ) {
          const daysRemaining = Math.min(
            this.PROFILE_UNLOCK_DAYS,
            Math.max(
              1,
              Math.ceil((new Date(existingUnlock.expiresAt).getTime() - now.getTime()) / 86400000),
            ),
          );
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
        await em.save(TenantSubscription, lockedSub);
      }

      const expiresAt = new Date(now.getTime() + this.PROFILE_UNLOCK_DAYS * 86400000);
      if (cleanCandidateId) {
        if (existingUnlock) {
          existingUnlock.unlockedAt = now;
          existingUnlock.expiresAt = expiresAt;
          if (actionType) existingUnlock.actionType = actionType;
          if (unlockedByUserId) existingUnlock.unlockedByUserId = unlockedByUserId;
          await em.save(CandidateProfileUnlock, existingUnlock);
        } else {
          const created = em.create(CandidateProfileUnlock, {
            tenantId: tenant.id,
            candidateId: cleanCandidateId,
            unlockedByUserId: unlockedByUserId || null,
            actionType: actionType || null,
            unlockedAt: now,
            expiresAt,
          });
          await em.save(CandidateProfileUnlock, created);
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

  async checkCandidateInviteQuota(tenantIdOrSlug?: string, requestedCount = 1) {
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

  async recordCandidateInvitesUsed(tenantIdOrSlug?: string, sentCount = 0) {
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

  async upgradePlan(tenantIdOrSlug: string, planCodeOrId: string, billingCycle: 'monthly' | 'yearly' = 'monthly', paymentMethod = 'Online Card (•••• 4242)') {
    const tenant = await this.resolveTenant(tenantIdOrSlug);
    let plan = await this.planRepo.findOne({ where: { code: planCodeOrId } });
    if (!plan) {
      plan = await this.planRepo.findOne({ where: { id: planCodeOrId } });
    }
    if (!plan) throw new NotFoundException(`Subscription plan ${planCodeOrId} not found`);

    let sub = await this.subRepo.findOne({ where: { tenantId: tenant.id } });
    const now = new Date();
    const periodEnd = new Date(now.getTime() + (billingCycle === 'yearly' ? 365 : 30) * 86400000);

    if (sub) {
      sub.planId = plan.id;
      sub.status = SubscriptionStatus.ACTIVE;
      sub.currentPeriodStart = now;
      sub.currentPeriodEnd = periodEnd;
      // Reset usage and add-on credits on plan cycle change
      sub.resumeDownloadsUsed = 0;
      sub.featuredJobsUsed = 0;
      sub.candidateInvitesUsed = 0;
      sub.extraActiveJobs = 0;
      sub.extraResumeDownloads = 0;
      sub.extraTeamSeats = 0;
      sub.extraCandidateInvites = 0;
      sub.extraFeaturedJobs = 0;
      await this.subRepo.save(sub);
    } else {
      sub = await this.subRepo.save({
        tenantId: tenant.id,
        planId: plan.id,
        status: SubscriptionStatus.ACTIVE,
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
      type: TransactionType.SUBSCRIPTION,
      status: TransactionStatus.PAID,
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

  async purchaseTopup(
    tenantIdOrSlug: string,
    topupType: string,
    paymentMethod = 'Online Card (•••• 4242)',
  ) {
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
        resolvedPlan = await resolveDefaultTrialPlan(this.planRepo);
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

    // Strict business rule: Add-ons are NOT allowed with Trial / Free plans
    if (!sub || isTrialOrFreePlan(sub.plan)) {
      throw new ForbiddenException(
        'Add-on packs are not available on the Trial plan. Please upgrade to a paid plan first.',
      );
    }

    const addon = await this.resolveAddonPack(topupType);
    const amount = Number(addon.priceMonthly || 0);
    const description = addon.name;
    const type =
      addon.maxTeamSeats > 0 && addon.maxActiveJobs === 0 && addon.maxResumeDownloads === 0
        ? TransactionType.SEAT_ADDON
        : TransactionType.QUOTA_TOPUP;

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
      status: TransactionStatus.PAID,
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
}
