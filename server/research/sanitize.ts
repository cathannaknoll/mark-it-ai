/**
 * Keeps customer-sensitive information out of external search queries.
 * Two layers: deterministic redaction here, then a planner that rewrites the
 * question as generic research topics (see planner.ts). The research call
 * only ever sees the planner's output, never the user's question or context.
 */
type Replacement = string | ((m: string) => string);
const PATTERNS: [RegExp, Replacement][] = [
  [/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[email]'],
  [/\bhttps?:\/\/\S+/gi, '[link]'],
  [/\b(?:www\.)\S+/gi, '[link]'],
  [/(?:\+?\d{1,2}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, '[phone]'],
  [/[$£€¥]\s?\d[\d,.]*\s?(?:k|m|mm|b|bn|million|billion|thousand)?\b/gi, '[amount]'],
  [/\b\d[\d,.]*\s?(?:k|m|mm|b|bn|million|billion|thousand)?\s?(?:usd|dollars|eur|gbp)\b/gi, '[amount]'],
  [/\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b/g, '[number]'],
  [/\b\d{4,}\b/g, (m: string) => (/^(19|20)\d{2}$/.test(m) ? m : '[number]')],
  [/\b(?:acct|account|invoice|order|po|customer|client)\s*(?:#|no\.?|number)?\s*[:#]?\s*[A-Z0-9-]{4,}\b/gi, '[reference]'],
];

export function redact(text: string, privateTerms: string[] = []): string {
  let out = text;
  for (const [re, rep] of PATTERNS) out = typeof rep === 'string' ? out.replace(re, rep) : out.replace(re, rep);
  for (const term of privateTerms.filter((t) => t.trim().length > 1)) {
    out = out.replace(new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'), '[company]');
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

/** True if a query still carries something redaction would remove. */
export function leaks(query: string, privateTerms: string[] = []): boolean {
  return redact(query, privateTerms) !== query.replace(/\s{2,}/g, ' ').trim();
}
