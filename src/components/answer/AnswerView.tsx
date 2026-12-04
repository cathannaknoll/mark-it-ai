import { useState } from 'react';
import type { Answer } from '../../../shared/answer';
import { AlfieAvatar } from '../../brand/Alfie';
import { Sparkle } from '../../brand/Sparkle';
import { sendFeedback, type FeedbackInput } from '../../lib/api';
import { track } from '../../lib/analytics';
import { BlockView, Sources } from './blocks';

/** Where this answer's evidence came from: stored knowledge, live research, or Alfie's reasoning. */
export function ProvenanceStrip({ answer }: { answer: Answer }) {
  const p = answer.provenance;
  if (!p || answer.kind !== 'live') return null;
  const lib = answer.sources.filter((s) => s.origin === 'library').length;
  const web = answer.sources.filter((s) => s.origin === 'web').length;
  return (
    <p className="mk-provenance" aria-label="Evidence used">
      {lib > 0 && <span className="mk-origin mk-origin--library">Stored knowledge · {lib} cited</span>}
      {web > 0 && <span className="mk-origin mk-origin--web">Live research · {web} cited</span>}
      {lib === 0 && web === 0 && <span className="mk-origin mk-origin--reasoning">Alfie’s reasoning · no sources cited</span>}
    </p>
  );
}

const REASONS: { id: NonNullable<FeedbackInput['reason']>; label: string }[] = [
  { id: 'inaccurate', label: 'Something is wrong' },
  { id: 'not_specific', label: 'Not specific enough' },
  { id: 'missing_sources', label: 'Needs sources' },
  { id: 'too_long', label: 'Too long' },
  { id: 'other', label: 'Something else' },
];

export function Feedback({ answer, conversationId }: { answer: Answer; conversationId?: string }) {
  const [state, setState] = useState<'idle' | 'down' | 'done'>('idle');
  if (answer.kind !== 'live') return null;
  const send = async (rating: FeedbackInput['rating'], reason?: FeedbackInput['reason']) => {
    setState('done');
    track('answer_feedback', { rating, reason });
    await sendFeedback({ answerId: answer.id, conversationId, rating, reason, topic: answer.topic });
  };
  if (state === 'done') return <p className="mk-feedback mk-feedback--done" role="status">Thanks. This helps Alfie improve.</p>;
  return (
    <div className="mk-feedback">
      {state === 'idle' ? (
        <>
          <span>Was this useful?</span>
          <button type="button" className="mk-chip" onClick={() => send(5)}>Yes</button>
          <button type="button" className="mk-chip" onClick={() => setState('down')}>Not quite</button>
        </>
      ) : (
        <>
          <span>What was missing?</span>
          {REASONS.map((r) => (
            <button key={r.id} type="button" className="mk-chip" onClick={() => send(2, r.id)}>{r.label}</button>
          ))}
        </>
      )}
    </div>
  );
}

/**
 * The signature answer surface (approved Ask Alfie board): Alfie's avatar in a
 * narrow column, the spark at the start of the answer, then an editorial
 * reading column. Not a chat bubble.
 */
export function AnswerView({ answer, onAsk, conversationId }: { answer: Answer; onAsk?: (q: string) => void; conversationId?: string }) {
  return (
    <article className="mk-answer" aria-label="Alfie's answer">
      <div className="mk-answer__avatar"><AlfieAvatar size={40} /></div>
      <div className="mk-answer__body">
        <header className="mk-answer__by">
          <span className="mk-answer__mini"><AlfieAvatar size={24} /></span>
          <span className="mk-answer__name">Alfie</span>
          <Sparkle size={14} state="arrive" />
          {answer.kind === 'sample' && (
            <span className="mk-badge mk-badge--sample" title="A fixed example that shows the answer format. Not produced by a live model.">
              Sample answer · not live
            </span>
          )}
        </header>
        <ProvenanceStrip answer={answer} />
        {answer.blocks.map((b, i) => (
          <BlockView key={i} block={b} sources={answer.sources} onAsk={onAsk} />
        ))}
        <Sources sources={answer.sources} />
        <Feedback answer={answer} conversationId={conversationId} />
        <p className="mk-answer__note">Alfie supports your professional judgment. Check important figures before you act on them.</p>
      </div>
    </article>
  );
}
