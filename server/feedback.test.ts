import { handleFeedback } from './feedback';
import { noEvents } from './knowledge/events';

describe('feedback (A12)', () => {
  const subject = { key: 'v:x', plan: 'visitor' as const, accountId: null };
  it('rejects malformed input', async () => {
    expect((await handleFeedback({ answerId: 'nope', rating: 9 }, { subject, events: noEvents, analytics: { send: async () => {} } })).status).toBe(400);
  });
  it('records low ratings as gaps with a re-redacted topic and sends no text to analytics', async () => {
    const gaps: { topic: string }[] = [];
    const sent: unknown[] = [];
    const r = await handleFeedback(
      { answerId: '6f1c1d1e-1111-4222-8333-944445555666', rating: 2, reason: 'not_specific', topic: 'pricing Globex 4,500 seats' },
      { subject, events: { ...noEvents, gap: async (g) => { gaps.push(g); } }, analytics: { send: async (e) => { sent.push(e); } } },
    );
    expect(r.status).toBe(200);
    expect(gaps[0].topic).toBe('pricing seats');
    expect(JSON.stringify(sent)).not.toMatch(/pricing|Globex/);
  });
});
