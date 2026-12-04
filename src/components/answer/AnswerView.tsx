import type { Answer } from '../../../shared/answer';
import { AlfieAvatar } from '../../brand/Alfie';
import { Sparkle } from '../../brand/Sparkle';
import { BlockView, Sources } from './blocks';

/**
 * The signature answer surface (approved Ask Alfie board): Alfie's avatar in a
 * narrow column, the spark at the start of the answer, then an editorial
 * reading column. Not a chat bubble.
 */
export function AnswerView({ answer, onAsk }: { answer: Answer; onAsk?: (q: string) => void }) {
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
        {answer.blocks.map((b, i) => (
          <BlockView key={i} block={b} sources={answer.sources} onAsk={onAsk} />
        ))}
        <Sources sources={answer.sources} />
        <p className="mk-answer__note">Alfie supports your professional judgment. Check important figures before you act on them.</p>
      </div>
    </article>
  );
}
