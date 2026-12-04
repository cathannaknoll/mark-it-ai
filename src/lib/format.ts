import type { Figure } from '../../shared/answer';

const nf = (opts: Intl.NumberFormatOptions) => new Intl.NumberFormat('en-US', opts);

export function formatFigure(f: Pick<Figure, 'value' | 'unit' | 'currency'>): string {
  switch (f.unit) {
    case 'currency':
      return nf({ style: 'currency', currency: f.currency ?? 'USD', maximumFractionDigits: Math.abs(f.value) >= 100 ? 0 : 2 }).format(f.value);
    case 'percent':
      return nf({ style: 'percent', maximumFractionDigits: 1 }).format(f.value);
    case 'ratio':
      return `${nf({ maximumFractionDigits: 2 }).format(f.value)}x`;
    case 'months':
      return `${nf({ maximumFractionDigits: 1 }).format(f.value)} mo`;
    case 'days':
      return `${nf({ maximumFractionDigits: 0 }).format(f.value)} days`;
    default:
      return nf({ maximumFractionDigits: f.value < 10 ? 1 : 0 }).format(f.value);
  }
}

export function formatChange(absolute: number, relative: number | null, unit: Figure['unit'], currency?: string) {
  const sign = absolute > 0 ? '+' : absolute < 0 ? '−' : '';
  const abs = formatFigure({ value: Math.abs(absolute), unit, currency });
  const rel = relative === null ? '' : ` (${sign}${nf({ style: 'percent', maximumFractionDigits: 1 }).format(Math.abs(relative))})`;
  return `${sign}${abs}${rel}`;
}

export const EVIDENCE_LABEL: Record<Figure['evidence'], string> = {
  verified: 'Verified data',
  benchmark: 'Research benchmark',
  assumption: 'Your assumption',
  illustrative: 'Illustrative',
  modeled: 'Modeled',
  forecast: 'Forecast',
};

/** Year (and month) from an ISO-ish date, for "published" labels. */
export function formatPublished(iso: string): string {
  const [y, m] = iso.split('-');
  if (!m) return y;
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
}
