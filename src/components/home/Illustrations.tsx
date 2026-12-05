/**
 * Homepage illustrations in the catherineknoll.com illustration style
 * (Glacier Editorial: hexagon icon badges on white cards, a dotted journey
 * path, outline icons, numbered serif milestones), recolored to the
 * mark-it ai palette. Lavender appears only as the spark.
 * Decorative: hidden from assistive technology because the adjacent text
 * carries the meaning.
 */

const INK = '#0B4442';
const STAGE = [
  { fill: '#A9E2E0', icon: INK },
  { fill: '#6CCDCA', icon: INK },
  { fill: '#01A9A3', icon: '#FFFFFF' },
  { fill: '#0B4442', icon: '#FFFFFF' },
] as const;

/** Flat-sided hexagon centered on (cx, cy). */
function hex(cx: number, cy: number, r: number) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
}

const SPARK = 'M0 -9 L2.2 -2.2 L9 0 L2.2 2.2 L0 9 L-2.2 2.2 L-9 0 L-2.2 -2.2Z';

interface CardProps {
  stage: 0 | 1 | 2 | 3;
  label: string;
  tags: string;
  /** Dotted path: enters at left y, leaves at right y. */
  from: number;
  to: number;
  spark?: boolean;
  children: React.ReactNode;
}

/** A white card with a hexagon badge, the dotted journey path behind it and a tag line below. */
function StageCard({ stage, label, tags, from, to, spark, children }: CardProps) {
  const s = STAGE[stage];
  const id = `mk-shadow-${stage}`;
  return (
    <svg viewBox="0 0 240 170" className="mk-art" aria-hidden="true" focusable="false">
      <defs>
        <filter id={id} x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor={INK} floodOpacity="0.10" />
        </filter>
      </defs>
      <path
        d={`M0 ${from} C 60 ${from}, 70 ${(from + to) / 2 + 26}, 120 ${(from + to) / 2} S 190 ${to}, 240 ${to}`}
        fill="none"
        stroke={INK}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="0.1 8"
      />
      <rect x="40" y="12" width="160" height="120" rx="16" fill="#FFFFFF" filter={`url(#${id})`} />
      <text x="120" y="38" textAnchor="middle" fontFamily="Geist, system-ui, sans-serif" fontWeight="600" fontSize="14" letterSpacing="-0.2" fill={INK}>
        {label}
      </text>
      <polygon points={hex(120, 88, 34)} fill={s.fill} />
      <g fill="none" stroke={s.icon} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" transform="translate(120 88)">
        {children}
      </g>
      {spark && <path d={SPARK} fill="#C59FF1" transform="translate(152 58)" />}
      <text x="120" y="158" textAnchor="middle" fontFamily="Geist, system-ui, sans-serif" fontWeight="500" fontSize="12.5" letterSpacing="-0.1" fill={INK} fillOpacity="0.8">
        {tags}
      </text>
    </svg>
  );
}

/** Research it: a magnifying glass over the market. */
export function ResearchArt() {
  return (
    <StageCard stage={0} label="Research" tags="Markets · Customers · Rivals" from={118} to={96} spark>
      <circle cx="-4" cy="-4" r="12" />
      <path d="M5 5 L14 14" />
    </StageCard>
  );
}

/** Challenge it: two options, one chosen. */
export function ChallengeArt() {
  return (
    <StageCard stage={1} label="Challenge" tags="Assumptions · Options · Focus" from={96} to={110}>
      <path d="M-14 12 L-14 2 Q-14 -6 -6 -6 L12 -6" />
      <path d="M5 -13 L12 -6 L5 1" />
      <path d="M-14 2 Q-14 10 -4 12" strokeOpacity="0.45" />
    </StageCard>
  );
}

/** Model it: a bar chart, the same icon family as the catherineknoll.com monitoring badge. */
export function ModelArt() {
  return (
    <StageCard stage={2} label="Model" tags="ROI · Budget · Scenarios" from={110} to={92}>
      <path d="M-15 -14 V14 H16" />
      <path d="M-7 8 V0" />
      <path d="M1 8 V-8" />
      <path d="M9 8 V-3" />
    </StageCard>
  );
}

/** Build it: a plan with its first step done, from the same outline icon family. */
export function BuildArt() {
  return (
    <StageCard stage={3} label="Build" tags="Plans · Roadmaps · KPIs" from={92} to={112}>
      <rect x="-14" y="-15" width="28" height="30" rx="4" />
      <path d="M-14 -5 H14" />
      <path d="M-7 5 L-2 10 L7 1" />
    </StageCard>
  );
}

/** "Research it. Challenge it. Model it. Build it." as a dotted journey with numbered serif milestones. */
export function ProgressionPath() {
  return (
    <svg viewBox="0 0 800 70" className="mk-progression__path" aria-hidden="true" focusable="false" preserveAspectRatio="none">
      <path
        d="M10 40 C 120 10, 220 62, 300 36 S 520 14, 600 38 S 740 54, 790 32"
        fill="none"
        stroke={INK}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="0.1 9"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
