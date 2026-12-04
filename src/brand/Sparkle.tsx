/**
 * The four-point spark from the logo, used as Alfie's intelligence marker.
 * state="working" pulses gently (off under reduced motion). Not a spinner.
 */
export function Sparkle({ size = 18, state = 'still', label }: { size?: number; state?: 'still' | 'working' | 'arrive'; label?: string }) {
  return (
    <svg
      className={`mk-sparkle mk-sparkle--${state}`}
      viewBox="28 -4 10 10"
      width={size}
      height={size}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <path d="M33 -4l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z" fill="#C59FF1" />
    </svg>
  );
}
