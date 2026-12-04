import { decide, toAllowance } from './index';
import type { PlanLimits } from '../config';

const L: PlanLimits = { requestsPerMonth: 2, researchPerMonth: 1, requestsPerMinute: 2, maxInputChars: 100, maxOutputTokens: 100 };

describe('decide', () => {
  it('counts requests and blocks at the monthly limit', () => {
    const t = Date.UTC(2026, 11, 4, 12);
    const a = decide(null, L, 'standard', t);
    expect(a.allowed).toBe(true);
    const b = decide(a.record, L, 'standard', t + 61_000);
    expect(b.allowed).toBe(true);
    const c = decide(b.record, L, 'standard', t + 122_000);
    expect(c).toMatchObject({ allowed: false, reason: 'monthly' });
  });
  it('rate limits bursts', () => {
    const t = Date.UTC(2026, 11, 4, 12);
    const a = decide(null, { ...L, requestsPerMonth: 10 }, 'standard', t);
    const b = decide(a.record, { ...L, requestsPerMonth: 10 }, 'standard', t + 1000);
    const c = decide(b.record, { ...L, requestsPerMonth: 10 }, 'standard', t + 2000);
    expect(c).toMatchObject({ allowed: false, reason: 'rate' });
  });
  it('resets in a new month', () => {
    const nov = Date.UTC(2026, 10, 30, 12);
    const used = { month: '2026-11', requests: 2, research: 1, recent: [] };
    expect(decide(used, L, 'standard', nov).allowed).toBe(false);
    expect(decide(used, L, 'standard', Date.UTC(2026, 11, 1, 1)).allowed).toBe(true);
  });
  it('refuses research when the plan has none', () => {
    expect(decide(null, { ...L, researchPerMonth: 0 }, 'research')).toMatchObject({ allowed: false, reason: 'research-unavailable' });
  });
  it('reports the allowance', () => {
    const a = toAllowance('free', { month: '2026-12', requests: 3, research: 0, recent: [] }, L, new Date(Date.UTC(2026, 11, 4)));
    expect(a).toMatchObject({ plan: 'free', requestsUsed: 3, requestsLimit: 2, resetsAt: '2027-01-01T00:00:00.000Z' });
  });
});
