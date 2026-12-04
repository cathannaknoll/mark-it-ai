import type { Parsed } from './parse';

export interface Chunk {
  index: number;
  content: string;
  tokenCount: number;
  location: string;
}

/** Rough token estimate (about 4 characters per token for English prose). */
export const estimateTokens = (s: string) => Math.ceil(s.length / 4);

/**
 * Paragraph-aware chunking. Chunks stay inside one page, slide or sheet so the
 * location is accurate, target ~900 tokens and overlap by ~120 tokens.
 */
export function chunkParsed(p: Parsed, opts: { targetTokens?: number; overlapTokens?: number } = {}): Chunk[] {
  const target = (opts.targetTokens ?? 900) * 4;
  const overlap = (opts.overlapTokens ?? 120) * 4;
  const out: Chunk[] = [];
  for (const sec of p.sections) {
    const paras = sec.text.split(/\n{2,}|\n(?=[-•*\d])/).map((x) => x.trim()).filter(Boolean);
    const pieces: string[] = [];
    for (const para of paras) {
      if (para.length <= target) pieces.push(para);
      else {
        const sentences = para.match(/[^.!?\n]+[.!?]*\s*/g) ?? [para];
        let buf = '';
        for (const s of sentences) {
          if ((buf + s).length > target && buf) { pieces.push(buf.trim()); buf = ''; }
          if (s.length > target) for (let i = 0; i < s.length; i += target) pieces.push(s.slice(i, i + target));
          else buf += s;
        }
        if (buf.trim()) pieces.push(buf.trim());
      }
    }
    let cur = '';
    const flush = () => {
      if (!cur.trim()) return;
      out.push({ index: out.length, content: cur.trim(), tokenCount: estimateTokens(cur), location: sec.label });
      cur = cur.length > overlap ? cur.slice(cur.length - overlap).replace(/^\S*\s/, '') : '';
    };
    for (const piece of pieces) {
      if (cur && (cur + '\n\n' + piece).length > target) flush();
      cur = cur ? `${cur}\n\n${piece}` : piece;
    }
    if (cur.trim() && !(out.length && out[out.length - 1].location === sec.label && out[out.length - 1].content.endsWith(cur.trim()))) {
      out.push({ index: out.length, content: cur.trim(), tokenCount: estimateTokens(cur), location: sec.label });
    }
  }
  return out;
}
