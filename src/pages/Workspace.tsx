import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ask } from '../lib/api';
import { conversations, newId, titleFrom, type Conversation, type Turn } from '../lib/conversations';
import { useHealth } from '../lib/health';
import { Composer, type ComposerHandle } from '../components/composer/Composer';
import { AnswerView } from '../components/answer/AnswerView';
import { track } from '../lib/analytics';
import { Sidebar } from '../components/workspace/Sidebar';
import { Sparkle } from '../brand/Sparkle';
import { AlfieAvatar } from '../brand/Alfie';
import { Logo } from '../brand/Mark';
import { cmoSample, CMO_QUESTION, sampleAnswer, SAMPLE_QUESTION } from '../fixtures/sample-answer';

export function Workspace() {
  const { id } = useParams();
  const nav = useNavigate();
  const location = useLocation();
  const health = useHealth();
  const [conv, setConv] = useState<Conversation | null>(() => (id ? conversations.get(id) : null));
  const [navOpen, setNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const composer = useRef<ComposerHandle>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const started = useRef<Set<string>>(new Set());

  useEffect(() => {
    setConv(id ? conversations.get(id) : null);
    setNavOpen(false);
  }, [id]);

  const persist = useCallback((c: Conversation) => {
    conversations.save(c);
    setConv({ ...c });
  }, []);

  const updateTurn = useCallback(
    (convId: string, turnId: string, patch: Partial<Turn>) => {
      const c = conversations.get(convId);
      if (!c) return;
      c.turns = c.turns.map((t) => (t.id === turnId ? { ...t, ...patch } : t));
      persist(c);
    },
    [persist],
  );

  const run = useCallback(
    async (c: Conversation, turn: Turn, sample: boolean) => {
      if (started.current.has(turn.id)) return;
      started.current.add(turn.id);
      if (sample) {
        track('sample_viewed');
        updateTurn(c.id, turn.id, { state: 'done', answer: turn.question === SAMPLE_QUESTION ? sampleAnswer() : cmoSample() });
        return;
      }
      const history = c.turns
        .filter((t) => t.id !== turn.id && t.state === 'done' && t.answer?.kind === 'live')
        .slice(-4)
        .flatMap((t) => [
          { role: 'user' as const, text: t.question },
          { role: 'assistant' as const, text: t.answer!.blocks.map((b) => ('text' in b ? b.text : 'headline' in b ? b.headline : '')).join('\n') },
        ]);
      track('ask_submitted', { mode: turn.mode });
      const res = await ask({ question: turn.question, mode: turn.mode, conversationId: c.id, history });
      track('answer_received', { mode: turn.mode, status: res.status });
      if (res.status === 'ok') updateTurn(c.id, turn.id, { state: 'done', answer: res.answer });
      else if (res.status === 'offline') updateTurn(c.id, turn.id, { state: 'offline', message: res.message });
      else if (res.status === 'limited') updateTurn(c.id, turn.id, { state: 'limited', message: res.message });
      else updateTurn(c.id, turn.id, { state: 'error', message: res.message });
    },
    [updateTurn],
  );

  // Run the pending turn handed over from the homepage (no page reload).
  useEffect(() => {
    if (!conv) return;
    const sample = Boolean((location.state as { sample?: boolean } | null)?.sample);
    const pending = conv.turns.find((t) => t.state === 'pending');
    if (pending) void run(conv, pending, sample);
    if (location.state) nav(location.pathname, { replace: true, state: null });
  }, [conv, location.state, location.pathname, nav, run]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [conv?.turns.length]);

  const submit = (question: string, mode: 'standard' | 'research', sample = false) => {
    const turn: Turn = { id: newId(), question, mode, state: 'pending' };
    if (!conv) {
      const c: Conversation = { id: newId(), title: titleFrom(question), updatedAt: new Date().toISOString(), turns: [turn] };
      conversations.save(c);
      nav(`/app/${c.id}`, { state: { run: true, sample } });
      return;
    }
    const c = { ...conv, turns: [...conv.turns, turn] };
    persist(c);
    void run(c, turn, sample);
  };

  const retry = (t: Turn) => {
    if (!conv) return;
    started.current.delete(t.id);
    updateTurn(conv.id, t.id, { state: 'pending', message: undefined });
    void run(conv, { ...t, state: 'pending' }, false);
  };

  return (
    <div className={`mk-ws${collapsed ? ' is-collapsed' : ''}${navOpen ? ' is-nav-open' : ''}`}>
      <Sidebar
        activeId={conv?.id}
        collapsed={collapsed}
        onToggle={() => setCollapsed((x) => !x)}
        onClose={() => setNavOpen(false)}
        onChanged={() => setConv(id ? conversations.get(id) : null)}
      />
      <div className="mk-ws__main">
        <header className="mk-ws__top">
          <button type="button" className="mk-icon-btn mk-ws__menu" aria-label="Open navigation" onClick={() => setNavOpen(true)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          <Link to="/" className="mk-ws__brand" aria-label="mark-it ai home"><Logo size={18} /></Link>
          <p className="mk-ws__title">{conv?.title ?? 'New conversation'}</p>
          {health.loaded && !health.live && <span className="mk-badge mk-badge--preview">Preview</span>}
        </header>

        <div className="mk-ws__scroll">
          <div className="mk-ws__column">
            {!conv && (
              <div className="mk-welcome">
                <AlfieAvatar size={56} />
                <h1 className="mk-welcome__h">What are you working on?</h1>
                <p>Ask Alfie about strategy, growth, research, budgets or a decision you need to make.</p>
              </div>
            )}

            {conv?.turns.map((t) => (
              <div key={t.id} className="mk-turn">
                <div className="mk-question">
                  <p>{t.question}</p>
                  {t.mode === 'research' && <span className="mk-badge">Research</span>}
                </div>

                {t.state === 'pending' && (
                  <div className="mk-working" role="status" aria-live="polite">
                    <Sparkle size={18} state="working" />
                    <span>Alfie is working on it</span>
                  </div>
                )}

                {t.state === 'done' && t.answer && <AnswerView answer={t.answer} conversationId={conv?.id} onAsk={(q) => submit(q, 'standard')} />}

                {t.state === 'offline' && (
                  <div className="mk-notice" role="status">
                    <p className="mk-notice__t">Alfie isn’t connected in this preview.</p>
                    <p>Your question is saved here, and nothing was sent to a model. Live answers switch on once the model, sources and usage controls are verified.</p>
                    <div className="mk-notice__actions">
                      <button type="button" className="mk-btn mk-btn--quiet" onClick={() => submit(CMO_QUESTION, 'standard', true)}>
                        See a sample answer to a different question
                      </button>
                      <button type="button" className="mk-link-btn" onClick={() => retry(t)}>Try again</button>
                    </div>
                  </div>
                )}

                {t.state === 'limited' && (
                  <div className="mk-notice mk-notice--warn" role="status">
                    <p className="mk-notice__t">You’ve reached this month’s allowance.</p>
                    <p>{t.message} Your conversations stay saved.</p>
                    <Link className="mk-btn mk-btn--quiet" to="/account">See plans and usage</Link>
                  </div>
                )}

                {t.state === 'error' && (
                  <div className="mk-notice mk-notice--error" role="alert">
                    <p className="mk-notice__t">Something went wrong.</p>
                    <p>{t.message}</p>
                    <button type="button" className="mk-btn mk-btn--quiet" onClick={() => retry(t)}>Try again</button>
                  </div>
                )}
              </div>
            ))}
            <div ref={endRef} />
          </div>
        </div>

        <div className="mk-ws__dock">
          <div className="mk-ws__column">
            <Composer
              ref={composer}
              variant="dock"
              label="Ask Alfie"
              busy={conv?.turns.some((t) => t.state === 'pending')}
              researchAvailable={health.research}
              onSubmit={(q, m) => submit(q, m)}
            />
            <p className="mk-ws__fine">Alfie can be wrong. Check important figures before you act on them.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
