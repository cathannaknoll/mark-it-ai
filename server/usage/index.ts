import type { Allowance } from '../../shared/answer';
import type { Plan, PlanLimits } from '../config';

/**
 * Server-side usage enforcement. Counters live in a server store keyed by the
 * subject, so refreshing the page or clearing the browser changes nothing.
 */
export interface UsageRecord {
  month: string; // YYYY-MM
  requests: number;
  research: number;
  /** Timestamps (ms) of recent requests, for the per-minute rate limit. */
  recent: number[];
}

export interface UsageStore {
  get(key: string): Promise<UsageRecord | null>;
  set(key: string, rec: UsageRecord): Promise<void>;
}

export const monthOf = (d = new Date()) => d.toISOString().slice(0, 7);
export const nextReset = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)).toISOString();

export type UsageDecision =
  | { allowed: true; record: UsageRecord }
  | { allowed: false; reason: 'monthly' | 'research' | 'rate' | 'research-unavailable'; record: UsageRecord };

export function decide(rec: UsageRecord | null, limits: PlanLimits, kind: 'standard' | 'research', now = Date.now()): UsageDecision {
  const month = monthOf(new Date(now));
  const r: UsageRecord = rec && rec.month === month ? { ...rec, recent: rec.recent.filter((t) => now - t < 60_000) } : { month, requests: 0, research: 0, recent: [] };
  if (r.recent.length >= limits.requestsPerMinute) return { allowed: false, reason: 'rate', record: r };
  if (limits.requestsPerMonth !== null && r.requests >= limits.requestsPerMonth) return { allowed: false, reason: 'monthly', record: r };
  if (kind === 'research') {
    if (limits.researchPerMonth === 0) return { allowed: false, reason: 'research-unavailable', record: r };
    if (limits.researchPerMonth !== null && r.research >= limits.researchPerMonth) return { allowed: false, reason: 'research', record: r };
  }
  return {
    allowed: true,
    record: { ...r, requests: r.requests + 1, research: r.research + (kind === 'research' ? 1 : 0), recent: [...r.recent, now] },
  };
}

export function toAllowance(plan: Plan, rec: UsageRecord | null, limits: PlanLimits, now = new Date()): Allowance {
  const current = rec && rec.month === monthOf(now) ? rec : null;
  return {
    plan,
    requestsUsed: current?.requests ?? 0,
    requestsLimit: limits.requestsPerMonth,
    researchUsed: current?.research ?? 0,
    researchLimit: limits.researchPerMonth,
    resetsAt: nextReset(now),
  };
}

export const LIMIT_MESSAGE: Record<Exclude<UsageDecision, { allowed: true }>['reason'], string> = {
  monthly: 'You have used this month’s request allowance.',
  research: 'You have used this month’s research allowance.',
  rate: 'That was a lot of requests in a short time. Wait a minute and try again.',
  'research-unavailable': 'Research mode is not included in your plan.',
};

/** In-memory store for tests and local development. */
export class MemoryUsageStore implements UsageStore {
  private m = new Map<string, UsageRecord>();
  async get(k: string) { return this.m.get(k) ?? null; }
  async set(k: string, r: UsageRecord) { this.m.set(k, r); }
}
