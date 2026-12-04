import type { Answer } from '../../shared/answer';

/**
 * Conversation history for this browser. Convenience only: it never grants
 * access or usage. Account-backed history replaces this once sign-in exists.
 * Stores question text and answers locally; nothing is sent to analytics.
 */
export interface Turn {
  id: string;
  question: string;
  mode: 'standard' | 'research';
  state: 'pending' | 'done' | 'offline' | 'limited' | 'error';
  message?: string;
  answer?: Answer;
}
export interface Conversation {
  id: string;
  title: string;
  updatedAt: string;
  saved?: boolean;
  turns: Turn[];
}

const KEY = 'markit.conversations.v1';

function read(): Conversation[] {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Conversation[]) : [];
  } catch {
    return [];
  }
}
function write(list: Conversation[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    /* storage full or blocked: history just will not persist */
  }
}

export const conversations = {
  list: () => read().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  get: (id: string) => read().find((c) => c.id === id) ?? null,
  save(c: Conversation) {
    const list = read().filter((x) => x.id !== c.id);
    write([{ ...c, updatedAt: new Date().toISOString() }, ...list]);
  },
  remove(id: string) {
    write(read().filter((c) => c.id !== id));
  },
  clear() {
    write([]);
  },
};

export const newId = () =>
  (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`).slice(0, 18);

export const titleFrom = (q: string) => (q.length > 60 ? `${q.slice(0, 57).trimEnd()}…` : q);
