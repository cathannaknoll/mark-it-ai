/**
 * Optional GA4. Loads only when VITE_GA4_MEASUREMENT_ID is set, never on
 * /admin, and only accepts a fixed set of content-free parameters: no
 * question text, answer text, document content or figures ever reach GA4.
 */
type Params = {
  mode?: 'standard' | 'research';
  rating?: number;
  reason?: string;
  domain?: string;
  origin?: 'web' | 'library' | 'user';
  status?: string;
};
export type GaEvent = 'ask_submitted' | 'answer_received' | 'answer_feedback' | 'citation_click' | 'sample_viewed';

const ALLOWED: (keyof Params)[] = ['mode', 'rating', 'reason', 'domain', 'origin', 'status'];
const id = import.meta.env.VITE_GA4_MEASUREMENT_ID as string | undefined;
let loaded = false;

declare global {
  interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void }
}

function isAdmin() {
  return typeof location !== 'undefined' && location.pathname.startsWith('/admin');
}

export function initAnalytics() {
  if (!id || loaded || isAdmin() || typeof document === 'undefined') return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer!.push(arguments); };
  window.gtag('js', new Date());
  // No page titles or full URLs with query strings; anonymized, no ad signals.
  window.gtag('config', id, { send_page_view: true, allow_google_signals: false, allow_ad_personalization_signals: false, page_location: location.origin + location.pathname, page_title: 'mark-it ai' });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(s);
}

/** Keeps only allowed keys with short, safe values. Exported for tests. */
export function cleanParams(p: Params & Record<string, unknown>): Params {
  const out: Record<string, unknown> = {};
  for (const k of ALLOWED) {
    const v = p[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = v;
    else if (typeof v === 'string' && /^[a-z0-9._-]{1,64}$/i.test(v)) out[k] = v;
  }
  return out as Params;
}

export function track(event: GaEvent, params: Params = {}) {
  if (!id || !window.gtag || isAdmin()) return;
  window.gtag('event', event, cleanParams(params));
}
