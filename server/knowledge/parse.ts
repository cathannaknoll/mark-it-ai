/**
 * Text extraction for the knowledge library. Each parser has a size ceiling,
 * ignores macros and embedded objects, and returns plain text only.
 */
export type FileKind = 'pdf' | 'docx' | 'pptx' | 'xlsx' | 'csv' | 'txt' | 'html';

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_TEXT_CHARS = 2_000_000;

const BY_EXT: Record<string, FileKind> = {
  pdf: 'pdf', docx: 'docx', pptx: 'pptx', xlsx: 'xlsx', csv: 'csv', txt: 'txt', md: 'txt', html: 'html', htm: 'html',
};
const BY_MIME: Record<string, FileKind> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'text/csv': 'csv',
  'text/plain': 'txt',
  'text/markdown': 'txt',
  'text/html': 'html',
};

export function detectKind(name: string, mime?: string | null): FileKind | null {
  const m = (mime ?? '').split(';')[0].trim().toLowerCase();
  if (BY_MIME[m]) return BY_MIME[m];
  const ext = name.toLowerCase().split('.').pop() ?? '';
  return BY_EXT[ext] ?? null;
}

export interface Parsed {
  text: string;
  /** Page, slide or sheet boundaries, so chunks can cite a location. */
  sections: { label: string; text: string }[];
}

export class ParseError extends Error {}

function clean(s: string): string {
  return s.replace(/\u0000/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function finish(sections: Parsed['sections']): Parsed {
  const kept = sections.map((s) => ({ label: s.label, text: clean(s.text) })).filter((s) => s.text);
  const text = kept.map((s) => s.text).join('\n\n');
  if (!text) throw new ParseError('No readable text found. Scanned documents need OCR before upload.');
  if (text.length > MAX_TEXT_CHARS) throw new ParseError('Document text is larger than the 2 million character limit.');
  return { text, sections: kept };
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
}

export function htmlToText(html: string): { title: string | null; text: string } {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? null;
  const body = html
    .replace(/<(script|style|noscript|svg|iframe|template|nav|footer|form)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(br|\/p|\/div|\/h[1-6]|\/li|\/tr|\/section|\/article)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  return { title: title ? decodeXmlEntities(title) : null, text: decodeXmlEntities(body).replace(/[ \t\f\v]+/g, ' ') };
}

async function parsePdf(buf: Uint8Array): Promise<Parsed> {
  const { getDocumentProxy, extractText } = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(buf), { isEvalSupported: false });
  const { text } = await extractText(pdf, { mergePages: false });
  return finish((text as string[]).map((t, i) => ({ label: `Page ${i + 1}`, text: t })));
}

async function parseDocx(buf: Uint8Array): Promise<Parsed> {
  const mammoth = await import('mammoth');
  const { value } = await mammoth.extractRawText({ buffer: Buffer.from(buf) });
  return finish([{ label: 'Document', text: value }]);
}

async function parsePptx(buf: Uint8Array): Promise<Parsed> {
  const { default: JSZip } = await import('jszip');
  const zip = await JSZip.loadAsync(buf);
  const slides = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/(\d+)/)![1]) - Number(b.match(/(\d+)/)![1]));
  const out: Parsed['sections'] = [];
  for (const [i, name] of slides.entries()) {
    const xml = await zip.file(name)!.async('string');
    const paras = xml.split(/<\/a:p>/).map((p) => [...p.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((m) => decodeXmlEntities(m[1])).join(''));
    const notesName = `ppt/notesSlides/notesSlide${name.match(/(\d+)/)![1]}.xml`;
    let notes = '';
    if (zip.file(notesName)) {
      const nx = await zip.file(notesName)!.async('string');
      notes = [...nx.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((m) => decodeXmlEntities(m[1])).join(' ');
    }
    out.push({ label: `Slide ${i + 1}`, text: paras.filter(Boolean).join('\n') + (notes ? `\nSpeaker notes: ${notes}` : '') });
  }
  return finish(out);
}

function cellText(v: unknown): string {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('result' in o) return cellText(o.result);
    if ('text' in o) return String(o.text);
    if (Array.isArray(o.richText)) return (o.richText as { text: string }[]).map((r) => r.text).join('');
    return '';
  }
  return String(v);
}

/** Tables become "Header: value" lines so each row stays meaningful when chunked. */
function rowsToText(rows: string[][]): string {
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!head) return '';
  if (!body.length) return head.join(' | ');
  return body.map((r) => head.map((h, i) => (r[i] ? `${h || `Column ${i + 1}`}: ${r[i]}` : '')).filter(Boolean).join('; ')).join('\n');
}

async function parseXlsx(buf: Uint8Array): Promise<Parsed> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(buf) as unknown as ArrayBuffer);
  const out: Parsed['sections'] = [];
  wb.eachSheet((ws) => {
    const rows: string[][] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const vals = (row.values as unknown[]).slice(1).map(cellText);
      rows.push(vals);
    });
    out.push({ label: `Sheet ${ws.name}`, text: rowsToText(rows) });
  });
  return finish(out);
}

async function parseCsv(buf: Uint8Array): Promise<Parsed> {
  const Papa = (await import('papaparse')).default;
  const res = Papa.parse<string[]>(new TextDecoder().decode(buf), { skipEmptyLines: true });
  return finish([{ label: 'Table', text: rowsToText(res.data.map((r) => r.map(String))) }]);
}

export async function parseFile(buf: Uint8Array, kind: FileKind): Promise<Parsed> {
  if (buf.byteLength > MAX_FILE_BYTES) throw new ParseError('File is larger than the 25 MB limit.');
  try {
    switch (kind) {
      case 'pdf': return await parsePdf(buf);
      case 'docx': return await parseDocx(buf);
      case 'pptx': return await parsePptx(buf);
      case 'xlsx': return await parseXlsx(buf);
      case 'csv': return await parseCsv(buf);
      case 'html': return finish([{ label: 'Page', text: htmlToText(new TextDecoder().decode(buf)).text }]);
      case 'txt': return finish([{ label: 'Document', text: new TextDecoder().decode(buf) }]);
    }
  } catch (e) {
    if (e instanceof ParseError) throw e;
    throw new ParseError(`Could not read this ${kind.toUpperCase()} file: ${(e as Error).message.slice(0, 200)}`);
  }
}
