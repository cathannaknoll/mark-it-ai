/**
 * Analytical illustrations for the homepage, built only from mark-it ai
 * ingredients: rounded diagonal bars, the four-point spark and simple
 * geometric forms, in the teal-led palette. Decorative: hidden from
 * assistive technology because the adjacent text carries the meaning.
 */
const SPARK = 'M33 -4l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z';
const Spark = ({ x, y, s = 16 }: { x: number; y: number; s?: number }) => (
  <path d={SPARK} fill="#C59FF1" transform={`translate(${x} ${y}) scale(${s / 10}) translate(-28 4)`} />
);

/** Research it: three overlapping market segments; the spark marks the opportunity where they meet. */
export function ResearchArt() {
  return (
    <svg viewBox="0 0 200 120" className="mk-art" aria-hidden="true" focusable="false">
      <circle cx="78" cy="58" r="40" fill="#A9E2E0" fillOpacity="0.75" />
      <circle cx="122" cy="58" r="40" fill="#3EDBD0" fillOpacity="0.45" />
      <circle cx="100" cy="88" r="28" fill="#0B4442" fillOpacity="0.18" />
      <circle cx="78" cy="58" r="40" fill="none" stroke="#0B4442" strokeOpacity="0.25" />
      <circle cx="122" cy="58" r="40" fill="none" stroke="#0B4442" strokeOpacity="0.25" />
      <Spark x={92} y={58} s={16} />
    </svg>
  );
}

/** Challenge it: a decision path. The weaker branch fades; the stronger one reaches the target. */
export function ChallengeArt() {
  return (
    <svg viewBox="0 0 200 120" className="mk-art" aria-hidden="true" focusable="false">
      <path d="M22 60 C 60 60, 70 30, 112 28" fill="none" stroke="#A9E2E0" strokeWidth="8" strokeLinecap="round" strokeDasharray="2 14" />
      <path d="M22 60 C 60 60, 74 90, 120 88 S 168 70, 176 60" fill="none" stroke="#01A9A3" strokeWidth="8" strokeLinecap="round" />
      <circle cx="22" cy="60" r="10" fill="#0B4442" />
      <rect x="104" y="18" width="20" height="20" rx="6" fill="#D6F1F0" stroke="#A9E2E0" />
      <circle cx="176" cy="60" r="14" fill="#0B4442" />
      <circle cx="176" cy="60" r="5" fill="#3EDBD0" />
    </svg>
  );
}

/** Model it: rounded bars (the brand stroke, upright) with a trend line. */
export function ModelArt() {
  const bars = [34, 50, 46, 66, 82];
  return (
    <svg viewBox="0 0 200 120" className="mk-art" aria-hidden="true" focusable="false">
      <line x1="16" y1="104" x2="184" y2="104" stroke="#D6E9E6" strokeWidth="2" />
      {bars.map((h, i) => (
        <rect key={i} x={30 + i * 32} y={104 - h} width="18" height={h} rx="9" fill={i === bars.length - 1 ? '#01A9A3' : i % 2 ? '#6CCDCA' : '#A9E2E0'} />
      ))}
      <path d="M39 66 L71 52 L103 58 L135 38 L167 20" fill="none" stroke="#0B4442" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="167" cy="20" r="5" fill="#0B4442" />
    </svg>
  );
}

/** Build it: phased execution as three rising diagonal strokes with checkpoints. */
export function BuildArt() {
  return (
    <svg viewBox="0 0 200 120" className="mk-art" aria-hidden="true" focusable="false">
      <rect x="22" y="70" width="60" height="18" rx="9" fill="#A9E2E0" transform="rotate(-18 52 79)" />
      <rect x="72" y="50" width="60" height="18" rx="9" fill="#6CCDCA" transform="rotate(-18 102 59)" />
      <rect x="122" y="30" width="60" height="18" rx="9" fill="#01A9A3" transform="rotate(-18 152 39)" />
      <circle cx="80" cy="66" r="6" fill="#0B4442" />
      <circle cx="130" cy="46" r="6" fill="#0B4442" />
      <Spark x={170} y={16} s={16} />
    </svg>
  );
}

/** "Research it. Challenge it. Model it. Build it." as four connected steps. */
export function ProgressionPath() {
  return (
    <svg viewBox="0 0 800 70" className="mk-progression__path" aria-hidden="true" focusable="false" preserveAspectRatio="none">
      <path d="M50 35 C 150 5, 250 65, 350 35 S 550 5, 650 35 S 740 50, 750 35" fill="none" stroke="#A9E2E0" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
