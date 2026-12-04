import type { Allowance, AskRequest, AskResponse } from '../../shared/answer';

/** Client for the server functions. Every limit is enforced on the server; nothing here grants access. */
export async function ask(req: AskRequest, signal?: AbortSignal): Promise<AskResponse> {
  try {
    const res = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
      signal,
    });
    if (res.status === 404) {
      return { status: 'offline', message: 'Alfie is not connected in this preview.' };
    }
    const data = (await res.json().catch(() => null)) as AskResponse | null;
    if (!data) return { status: 'error', message: 'Alfie could not be reached. Try again in a moment.' };
    return data;
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    return { status: 'offline', message: 'Alfie could not be reached from this preview.' };
  }
}

export async function getAllowance(): Promise<Allowance | null> {
  try {
    const res = await fetch('/api/usage');
    if (!res.ok) return null;
    return (await res.json()) as Allowance;
  } catch {
    return null;
  }
}

export interface FeedbackInput {
  answerId: string;
  conversationId?: string;
  rating: 1 | 2 | 3 | 4 | 5;
  reason?: 'inaccurate' | 'not_specific' | 'missing_sources' | 'too_long' | 'other';
  topic?: string;
}

/** Ratings only. No answer or question text is sent. */
export async function sendFeedback(f: FeedbackInput): Promise<boolean> {
  try {
    const res = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
    return res.ok;
  } catch {
    return false;
  }
}

export interface Health {
  live: boolean;
  research: boolean;
  knowledge?: boolean;
  accounts: boolean;
  billing: boolean;
}

export async function getHealth(): Promise<Health> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) throw new Error();
    return (await res.json()) as Health;
  } catch {
    return { live: false, research: false, accounts: false, billing: false };
  }
}
