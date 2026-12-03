import { Repository } from 'typeorm';
import { PlanCode, SubscriptionPlan } from './entities/subscription-plan.entity';

const TRIAL_CODES = new Set(['FREE', 'TRIAL', 'TRAIL', 'STARTER']);

export function isTrialOrFreePlan(
  plan?: { code?: string | null; priceMonthly?: number | string | null; name?: string | null } | null,
): boolean {
  if (!plan) return true;
  const code = (plan.code || '').toUpperCase().trim();
  const price = Number(plan.priceMonthly ?? 0);
  if (price <= 0) return true;
  if (TRIAL_CODES.has(code)) return true;
  return false;
}

export async function resolveDefaultTrialPlan(
  planRepo: Repository<SubscriptionPlan>,
): Promise<SubscriptionPlan | null> {
  const allActive = await planRepo.find({
    where: { isActive: true },
    order: { priceMonthly: 'ASC' },
  });

  const basePlans = allActive.filter((p) => (p.planType || 'PLAN') !== 'ADDON');
  const pool = basePlans.length > 0 ? basePlans : allActive;

  const byTrialCode = pool.find((p) => TRIAL_CODES.has((p.code || '').toUpperCase().trim()));
  if (byTrialCode) return byTrialCode;

  const byZeroPrice = pool.find((p) => Number(p.priceMonthly ?? 0) <= 0);
  if (byZeroPrice) return byZeroPrice;

  if (pool.length > 0) return pool[0];

  const anyPlan = await planRepo.find({ order: { priceMonthly: 'ASC' } });
  const anyBase = anyPlan.filter((p) => (p.planType || 'PLAN') !== 'ADDON');
  return anyBase[0] || anyPlan[0] || null;
}

export async function resolvePlanForRegistration(
  planRepo: Repository<SubscriptionPlan>,
  selectedPlan?: string,
): Promise<SubscriptionPlan | null> {
  const raw = (selectedPlan || '').toUpperCase().trim();
  if (!raw || raw === 'TRIAL' || raw === 'TRAIL' || raw === 'STARTER' || raw === 'FREE') {
    return resolveDefaultTrialPlan(planRepo);
  }

  const all = await planRepo.find({ where: { isActive: true }, order: { priceMonthly: 'ASC' } });
  const basePlans = all.filter((p) => (p.planType || 'PLAN') !== 'ADDON');
  const match = basePlans.find(
    (p) =>
      (p.code || '').toUpperCase().trim() === raw ||
      p.id === selectedPlan ||
      (raw === 'PROFESSIONAL' && (p.code || '').toUpperCase().trim() === PlanCode.PRO),
  );

  return match || resolveDefaultTrialPlan(planRepo);
}
