/**
 * The approved mark-it ai mark: lavender bar, overlapping teal bar, four-point
 * spark. Geometry is copied from the approved design board. Do not redraw.
 */
export function Mark({ size = 32, title = 'mark-it ai', spark = true, className }: { size?: number; title?: string | null; spark?: boolean; className?: string }) {
  const h = Math.round((size * 610) / 520);
  return (
    <svg
      className={className}
      viewBox="40 30 520 610"
      width={size}
      height={h}
      role={title ? 'img' : undefined}
      aria-label={title ?? undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
      overflow="visible"
    >
      <rect x="133" y="225" width="116" height="395" rx="58" fill="#C59FF1" transform="rotate(-25 191 422.5)" />
      <rect x="296" y="202" width="130" height="414" rx="65" fill="#01A9A3" transform="rotate(40 361 409)" />
      {spark && <path d="M33 -4l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z" fill="#C59FF1" transform="translate(527 112) scale(13) translate(-28 4)" />}
    </svg>
  );
}

/** Mark + "mark-it ai" wordmark (+ optional tagline). Proportions follow the brand rule: mark 1.8x the wordmark size. */
export function Logo({ size = 22, tone = 'light', tagline = false }: { size?: number; tone?: 'light' | 'dark'; tagline?: boolean }) {
  return (
    <span className={`mk-logo mk-logo--${tone}`} style={{ ['--wm' as string]: `${size}px` }}>
      <Mark size={Math.round(size * 1.8 * (520 / 610))} title={null} />
      <span className="mk-logo__text">
        <span className="mk-wordmark" aria-label="mark-it ai">
          mark-it<span className="mk-wordmark__ai"> ai</span>
        </span>
        {tagline && <Tagline className="mk-logo__tagline" />}
      </span>
    </span>
  );
}

/** The signature tagline: Instrument Serif regular, only "mark." in italic, -0.045em tracking. */
export function Tagline({ className = 'mk-tagline', as: Tag = 'span' }: { className?: string; as?: 'span' | 'p' | 'h1' }) {
  return (
    <Tag className={className}>
      Make your <em>mark.</em>
    </Tag>
  );
}
