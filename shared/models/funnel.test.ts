import { computeFunnel, change } from './funnel';

describe('computeFunnel', () => {
  it('walks budget through the funnel deterministically', () => {
    const r = computeFunnel({ budget: 100000, costPerLead: 200, leadToOpportunity: 0.2, winRate: 0.25, averageDealValue: 40000, contributionMargin: 0.6 });
    expect(r.leads).toBe(500);
    expect(r.opportunities).toBe(100);
    expect(r.customers).toBe(25);
    expect(r.revenue).toBe(1_000_000);
    expect(r.contribution).toBe(600_000);
    expect(r.netReturn).toBe(500_000);
    expect(r.roi).toBe(6);
    expect(r.costPerCustomer).toBe(4000);
  });
  it('handles zero budget and zero cost per lead without dividing by zero', () => {
    expect(computeFunnel({ budget: 0, costPerLead: 100, leadToOpportunity: 0.2, winRate: 0.2, averageDealValue: 1, contributionMargin: 1 }).roi).toBeNull();
    expect(computeFunnel({ budget: 1000, costPerLead: 0, leadToOpportunity: 0.2, winRate: 0.2, averageDealValue: 1, contributionMargin: 1 }).leads).toBe(0);
  });
  it('clamps rates to 0..1', () => {
    const r = computeFunnel({ budget: 1000, costPerLead: 10, leadToOpportunity: 4, winRate: -1, averageDealValue: 10, contributionMargin: 2 });
    expect(r.opportunities).toBe(100);
    expect(r.customers).toBe(0);
  });
});

describe('change', () => {
  it('returns absolute and relative change', () => {
    expect(change(200, 250)).toEqual({ absolute: 50, relative: 0.25 });
    expect(change(0, 10).relative).toBeNull();
  });
});
