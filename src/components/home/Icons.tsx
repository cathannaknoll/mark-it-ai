/**
 * Outline icon family for the homepage (same family as the catherineknoll.com
 * iconography): 24px grid, round caps and joins, one stroke weight.
 */
const P = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const SHAPES: Record<string, React.ReactNode> = {
  research: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></>,
  challenge: <><path d="M4 20v-7a5 5 0 0 1 5-5h11" /><path d="M16 4l4 4-4 4" /></>,
  model: <><path d="M3 3v18h18" /><path d="M8 17v-5" /><path d="M13 17V8" /><path d="M18 17v-8" /></>,
  build: <><rect x="4" y="3" width="16" height="18" rx="3" /><path d="M4 8h16" /><path d="M8.5 14.5l2.5 2.5 4.5-5" /></>,
  trend: <><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>,
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></>,
  flag: <><path d="M5 21V4" /><path d="M5 4h12l-2.5 4L17 12H5" /></>,
  funnel: <path d="M3 4h18l-7 8.5V19l-4 2v-8.5z" />,
  briefcase: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /><path d="M3 13h18" /></>,
  wallet: <><rect x="3" y="6" width="18" height="14" rx="2" /><path d="M3 10h18" /><path d="M16 15h2" /></>,
  layout: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18" /><path d="M9 9v11" /></>,
  growth: <><path d="M4 20V13" /><path d="M10 20V8" /><path d="M16 20V4" /><path d="M3 20h18" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8" /><path d="M18.5 14.8c1.6.8 2.5 2.6 2.5 5.2" /></>,
  heart: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" />,
  org: <><rect x="9" y="3" width="6" height="5" rx="1" /><rect x="3" y="16" width="6" height="5" rx="1" /><rect x="15" y="16" width="6" height="5" rx="1" /><path d="M12 8v4M6 16v-4h12v4" /></>,
  spark: <path d="M12 3l2.1 6.9L21 12l-6.9 2.1L12 21l-2.1-6.9L3 12l6.9-2.1z" />,
  gauge: <><path d="M4 17a8 8 0 1 1 16 0" /><path d="M12 17l4.5-4.5" /><circle cx="12" cy="17" r="1" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /><path d="M8 15h3" /></>,
};

export type IconName = keyof typeof SHAPES;

export function Icon({ name, size = 24, stroke = 1.8 }: { name: string; size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" strokeWidth={stroke} {...P} aria-hidden="true" focusable="false">
      {SHAPES[name] ?? SHAPES.spark}
    </svg>
  );
}
