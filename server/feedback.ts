import type { Subject } from './auth';
import type { AnalyticsSink } from './analytics';
import type { EventStore } from './knowledge/events';
import { topicLabel } from './research';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const REASONS = new Set(['inaccurate', 'not_specific', 'missing_sources', 'too_long', 'other']);

/** Ratings only. Low ratings become knowledge gaps under a redacted topic label. */
export async function handleFeedback(body: unknown, d: { subject: Subject; events: EventStore; analytics: AnalyticsSink }): Promise<{ status: number; body: { ok: boolean; message?: string } }> {
  const b = (body ?? {}) as Record<string, unknown>;
  const answerId = typeof b.answerId === 'string' && UUID.test(b.answerId) ? b.answerId : null;
  const rating = typeof b.rating === 'number' && Number.isInteger(b.rating) && b.rating >= 1 && b.rating <= 5 ? b.rating : null;
  if (!answerId || !rating) return { status: 400, body: { ok: false, message: 'Invalid feedback.' } };
  const reason = typeof b.reason === 'string' && REASONS.has(b.reason) ? (b.reason as never) : undefined;
  const conversationId = typeof b.conversationId === 'string' && ID_RE.test(b.conversationId) ? b.conversationId : undefined;
  const topic = typeof b.topic === 'string' ? topicLabel(b.topic.slice(0, 200)) : undefined;
  try {
    await d.events.feedback({ answerId, conversationId, rating, reason, subjectKey: d.subject.key, topic });
  } catch {
    return { status: 500, body: { ok: false } };
  }
  if (rating <= 2 && topic) await d.events.gap({ topic, reason: 'low_rating', answerId, conversationId });
  await d.analytics.send({ event: 'feedback', at: new Date().toISOString(), subjectKey: d.subject.key, plan: d.subject.plan, rating, conversationId });
  return { status: 200, body: { ok: true } };
}
