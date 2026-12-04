import type { FunnelInputs } from '../answer';

export interface FunnelResult {
  leads: number;
  opportunities: number;
  customers: number;
  revenue: number;
  contribution: number;
  /** contribution minus budget */
  netReturn: number;
  /** contribution / budget, or null when budget is 0 */
  roi: number | null;
  costPerCustomer: number | null;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Deterministic funnel return model. Pure function: same inputs, same output.
 * The language model never does this arithmetic; it only supplies inputs.
 */
export function computeFunnel(i: FunnelInputs): FunnelResult {
  const budget = Math.max(0, i.budget);
  const cpl = Math.max(0, i.costPerLead);
  const leads = cpl > 0 ? budget / cpl : 0;
  const opportunities = leads * clamp01(i.leadToOpportunity);
  const customers = opportunities * clamp01(i.winRate);
  const revenue = customers * Math.max(0, i.averageDealValue);
  const contribution = revenue * clamp01(i.contributionMargin);
  return {
    leads,
    opportunities,
    customers,
    revenue,
    contribution,
    netReturn: contribution - budget,
    roi: budget > 0 ? contribution / budget : null,
    costPerCustomer: customers > 0 ? budget / customers : null,
  };
}

/** Absolute and relative change between two values. */
export function change(baseline: number, proposed: number) {
  const absolute = proposed - baseline;
  const relative = baseline !== 0 ? absolute / Math.abs(baseline) : null;
  return { absolute, relative };
}
