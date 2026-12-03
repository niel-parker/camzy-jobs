"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isTrialOrFreePlan = isTrialOrFreePlan;
exports.resolveDefaultTrialPlan = resolveDefaultTrialPlan;
exports.resolvePlanForRegistration = resolvePlanForRegistration;
const subscription_plan_entity_1 = require("./entities/subscription-plan.entity");
const TRIAL_CODES = new Set(['FREE', 'TRIAL', 'TRAIL', 'STARTER']);
function isTrialOrFreePlan(plan) {
    if (!plan)
        return true;
    const code = (plan.code || '').toUpperCase().trim();
    const price = Number(plan.priceMonthly ?? 0);
    if (price <= 0)
        return true;
    if (TRIAL_CODES.has(code))
        return true;
    return false;
}
async function resolveDefaultTrialPlan(planRepo) {
    const allActive = await planRepo.find({
        where: { isActive: true },
        order: { priceMonthly: 'ASC' },
    });
    const basePlans = allActive.filter((p) => (p.planType || 'PLAN') !== 'ADDON');
    const pool = basePlans.length > 0 ? basePlans : allActive;
    const byTrialCode = pool.find((p) => TRIAL_CODES.has((p.code || '').toUpperCase().trim()));
    if (byTrialCode)
        return byTrialCode;
    const byZeroPrice = pool.find((p) => Number(p.priceMonthly ?? 0) <= 0);
    if (byZeroPrice)
        return byZeroPrice;
    if (pool.length > 0)
        return pool[0];
    const anyPlan = await planRepo.find({ order: { priceMonthly: 'ASC' } });
    const anyBase = anyPlan.filter((p) => (p.planType || 'PLAN') !== 'ADDON');
    return anyBase[0] || anyPlan[0] || null;
}
async function resolvePlanForRegistration(planRepo, selectedPlan) {
    const raw = (selectedPlan || '').toUpperCase().trim();
    if (!raw || raw === 'TRIAL' || raw === 'TRAIL' || raw === 'STARTER' || raw === 'FREE') {
        return resolveDefaultTrialPlan(planRepo);
    }
    const all = await planRepo.find({ where: { isActive: true }, order: { priceMonthly: 'ASC' } });
    const basePlans = all.filter((p) => (p.planType || 'PLAN') !== 'ADDON');
    const match = basePlans.find((p) => (p.code || '').toUpperCase().trim() === raw ||
        p.id === selectedPlan ||
        (raw === 'PROFESSIONAL' && (p.code || '').toUpperCase().trim() === subscription_plan_entity_1.PlanCode.PRO));
    return match || resolveDefaultTrialPlan(planRepo);
}
//# sourceMappingURL=subscription-helpers.js.map