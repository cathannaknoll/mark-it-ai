import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

/**
 * Approved public URL ingestion. HTTPS only, domain allowlist, every hop
 * (including redirects) re-checked, private and loopback addresses refused,
 * body size and time capped.
 */
export class UrlRefused extends Error {}

export const MAX_URL_BYTES = 10 * 1024 * 1024;

export function parseAllowlist(raw: string | undefined): string[] {
  return (raw ?? '').split(',').map((d) => d.trim().toLowerCase().replace(/^\*\./, '')).filter(Boolean);
}

export function hostAllowed(host: string, allow: string[]): boolean {
  const h = host.toLowerCase().replace(/\.$/, '');
  return allow.some((d) => h === d || h.endsWith(`.${d}`));
}

export function isPrivateAddress(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19)) || a >= 224
    );
  }
  if (v === 6) {
    const s = ip.toLowerCase();
    if (s === '::' || s === '::1') return true;
    const mapped = s.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateAddress(mapped[1]);
    return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(s) || s.startsWith('64:ff9b:') || s.startsWith('2001:db8');
  }
  return true;
}

export type Resolver = (host: string) => Promise<string[]>;
const defaultResolver: Resolver = async (h) => (await lookup(h, { all: true })).map((r) => r.address);

export async function checkUrl(raw: string, allow: string[], resolve: Resolver = defaultResolver): Promise<URL> {
  let u: URL;
  try { u = new URL(raw); } catch { throw new UrlRefused('That is not a valid URL.'); }
  if (u.protocol !== 'https:') throw new UrlRefused('Only https links can be ingested.');
  if (u.username || u.password) throw new UrlRefused('Links with credentials are not allowed.');
  if (u.port && u.port !== '443') throw new UrlRefused('Only the standard https port is allowed.');
  if (isIP(u.hostname.replace(/^\[|\]$/g, ''))) throw new UrlRefused('Use a domain name, not an IP address.');
  if (!allow.length || !hostAllowed(u.hostname, allow)) throw new UrlRefused(`${u.hostname} is not on the approved domain list.`);
  const addrs = await resolve(u.hostname).catch(() => [] as string[]);
  if (!addrs.length) throw new UrlRefused(`${u.hostname} could not be resolved.`);
  if (addrs.some(isPrivateAddress)) throw new UrlRefused(`${u.hostname} resolves to a private address.`);
  u.hash = '';
  return u;
}

export interface Fetched {
  finalUrl: string;
  contentType: string;
  body: Uint8Array;
  lastModified: string | null;
}

export async function safeFetch(
  raw: string,
  allow: string[],
  opts: { resolve?: Resolver; fetchImpl?: typeof fetch; maxBytes?: number; timeoutMs?: number } = {},
): Promise<Fetched> {
  const f = opts.fetchImpl ?? fetch;
  const max = opts.maxBytes ?? MAX_URL_BYTES;
  let url = await checkUrl(raw, allow, opts.resolve);
  for (let hop = 0; hop < 4; hop++) {
    const res = await f(url.toString(), {
      redirect: 'manual',
      signal: AbortSignal.timeout(opts.timeoutMs ?? 15_000),
      headers: { 'user-agent': 'mark-it-ai knowledge ingest (+https://mark-it.ai)', accept: 'text/html,application/pdf,text/plain,*/*;q=0.5' },
    });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) throw new UrlRefused('Redirect without a location.');
      url = await checkUrl(new URL(loc, url).toString(), allow, opts.resolve);
      continue;
    }
    if (!res.ok) throw new UrlRefused(`The page returned ${res.status}.`);
    const declared = Number(res.headers.get('content-length') ?? 0);
    if (declared > max) throw new UrlRefused('The page is larger than the size limit.');
    const reader = res.body?.getReader();
    const parts: Uint8Array[] = [];
    let total = 0;
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > max) { await reader.cancel(); throw new UrlRefused('The page is larger than the size limit.'); }
        parts.push(value);
      }
    }
    const body = new Uint8Array(total);
    let o = 0;
    for (const p of parts) { body.set(p, o); o += p.byteLength; }
    return { finalUrl: url.toString(), contentType: res.headers.get('content-type') ?? '', body, lastModified: res.headers.get('last-modified') };
  }
  throw new UrlRefused('Too many redirects.');
}
