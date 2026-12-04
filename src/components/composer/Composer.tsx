import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from 'react';
import { EXAMPLE_QUESTIONS } from '../../lib/prompts';

export interface ComposerHandle {
  focus: () => void;
  fill: (text: string) => void;
}

interface Props {
  variant?: 'hero' | 'dock';
  onSubmit: (text: string, mode: 'standard' | 'research') => void;
  busy?: boolean;
  researchAvailable?: boolean;
  initialMode?: 'standard' | 'research';
  label?: string;
}

const usePrefersReducedMotion = () => {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return reduced;
};

/**
 * The prompt composer. Enter sends, Shift+Enter adds a line. The placeholder
 * rotates through example questions only while the field is idle, stops on
 * focus or typing, and does not rotate under reduced motion. Examples are
 * never submitted automatically.
 */
export const Composer = forwardRef<ComposerHandle, Props>(function Composer(
  { variant = 'hero', onSubmit, busy = false, researchAvailable = false, initialMode = 'standard', label = 'Ask Alfie' },
  ref,
) {
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  const [mode, setMode] = useState<'standard' | 'research'>(initialMode);
  const [exampleIdx, setExampleIdx] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);
  const reduced = usePrefersReducedMotion();
  const id = useId();
  const rotating = variant === 'hero' && !focused && value === '' && !reduced;

  useImperativeHandle(ref, () => ({
    focus: () => area.current?.focus(),
    fill: (text: string) => {
      setValue(text);
      requestAnimationFrame(() => {
        const el = area.current;
        if (!el) return;
        el.focus();
        el.setSelectionRange(text.length, text.length);
      });
    },
  }));

  useEffect(() => {
    if (!rotating) return;
    const t = window.setInterval(() => setExampleIdx((i) => (i + 1) % EXAMPLE_QUESTIONS.length), 3200);
    return () => window.clearInterval(t);
  }, [rotating]);

  // Auto-grow the field up to a cap.
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, variant === 'hero' ? 260 : 200)}px`;
  }, [value, variant]);

  const placeholder = variant === 'dock' ? 'Ask a follow-up' : rotating ? EXAMPLE_QUESTIONS[exampleIdx] : 'What are you working on?';
  const canSend = value.trim().length > 0 && !busy;

  const send = () => {
    if (!canSend) return;
    onSubmit(value.trim(), mode);
    setValue('');
  };

  return (
    <form
      className={`mk-composer mk-composer--${variant}${focused ? ' is-focused' : ''}`}
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <label htmlFor={id} className="mk-visually-hidden">{label}</label>
      {variant === 'hero' && (
        <span className="mk-composer__label" aria-hidden="true">{label}</span>
      )}
      <textarea
        id={id}
        ref={area}
        rows={variant === 'hero' ? 3 : 1}
        value={value}
        placeholder={placeholder}
        aria-describedby={`${id}-hint`}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            send();
          }
        }}
      />
      <div className="mk-composer__bar">
        <div className="mk-composer__tools">
          <button
            type="button"
            className={`mk-toggle${mode === 'research' ? ' is-on' : ''}`}
            aria-pressed={mode === 'research'}
            disabled={!researchAvailable}
            title={researchAvailable ? 'Research mode searches current sources and uses more of your allowance.' : 'Research mode needs live search, which is not connected yet.'}
            onClick={() => setMode((m) => (m === 'research' ? 'standard' : 'research'))}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="M15.5 15.5 21 21" />
            </svg>
            Research
          </button>
          <span id={`${id}-hint`} className="mk-composer__hint">
            Enter to send · Shift+Enter for a new line
          </span>
        </div>
        <button type="submit" className="mk-send" disabled={!canSend} aria-label={busy ? 'Alfie is working' : 'Send'}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
        </button>
      </div>
    </form>
  );
});
