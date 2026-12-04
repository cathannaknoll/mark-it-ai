import { createHash } from 'node:crypto';

/** Hash of normalized text: whitespace and case changes do not create a new version. */
export function contentHash(text: string): string {
  const norm = text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
  return createHash('sha256').update(norm).digest('hex');
}

export function bytesHash(buf: Uint8Array): string {
  return createHash('sha256').update(buf).digest('hex');
}
