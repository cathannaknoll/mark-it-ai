// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { vector } from '@electric-sql/pglite-pgvector'

const DIR = join(__dirname, '../../supabase/migrations')
const DIM = 1536

/** A deterministic unit vector pointing mostly along one axis. */
function axis(i: number, noise = 0): string {
  const v = new Array(DIM).fill(0)
  v[i] = 1
  if (noise) v[(i + 1) % DIM] = noise
  return `[${v.join(',')}]`
}

let db: PGlite

async function addDoc(opts: {
  title: string
  content: string
  emb: string | null
  approval?: string
  rights?: string
  status?: string
  note?: string | null
  category?: string
  version?: number
  currentVersion?: number
}) {
  const r = await db.query<{ id: string }>(
    `insert into knowledge_documents (title, source_type, usage_rights, approval_status, status, license_note, category, current_version)
     values ($1, 'file', $2, $3, $4, $5, $6, $7) returning id`,
    [
      opts.title,
      opts.rights ?? 'public',
      opts.approval ?? 'approved',
      opts.status ?? 'indexed',
      opts.note ?? null,
      opts.category ?? null,
      opts.currentVersion ?? 1,
    ],
  )
  const id = r.rows[0].id
  await db.query(
    `insert into knowledge_chunks (document_id, version, chunk_index, content, embedding) values ($1, $2, 0, $3, $4)`,
    [id, opts.version ?? 1, opts.content, opts.emb],
  )
  return id
}

async function match(text: string | null, emb: string | null, count = 8) {
  const r = await db.query<{ title: string; vector_rank: number | null; keyword_rank: number | null }>(
    `select * from match_knowledge($1::vector, $2, $3)`,
    [emb, text, count],
  )
  return r.rows
}

beforeAll(async () => {
  db = new PGlite({ extensions: { vector } })
  for (const f of readdirSync(DIR).filter((n) => n.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(join(DIR, f), 'utf8'))
  }
}, 60_000)

describe('knowledge engine migrations (A1-A3)', () => {
  it('applies cleanly and enables RLS on every table', async () => {
    const r = await db.query<{ relname: string; relrowsecurity: boolean }>(
      `select relname, relrowsecurity from pg_class where relkind = 'r' and relnamespace = 'public'::regnamespace`,
    )
    expect(r.rows.length).toBeGreaterThanOrEqual(10)
    for (const row of r.rows) expect(row.relrowsecurity, row.relname).toBe(true)
  })

  it('fuses keyword-only and vector-only matches', async () => {
    await addDoc({ title: 'Keyword doc', content: 'Customer acquisition cost benchmarks for logistics', emb: axis(500) })
    await addDoc({ title: 'Vector doc', content: 'Unrelated wording about something else', emb: axis(10, 0.1) })
    await addDoc({ title: 'Both doc', content: 'acquisition cost and payback period', emb: axis(10) })
    const rows = await match('acquisition cost', axis(10))
    const titles = rows.map((r) => r.title)
    expect(titles[0]).toBe('Both doc')
    expect(titles).toContain('Keyword doc')
    expect(titles).toContain('Vector doc')
    const kw = rows.find((r) => r.title === 'Keyword doc')!
    expect(kw.keyword_rank).not.toBeNull()
  })

  it('works with keyword only (no embedding available)', async () => {
    const rows = await match('payback period', null)
    expect(rows.map((r) => r.title)).toEqual(['Both doc'])
  })

  it('never returns pending, rejected, internal, failed, deleted or old-version content', async () => {
    const secret = 'zebracorn retention study'
    await addDoc({ title: 'Pending', content: secret, emb: axis(20), approval: 'pending' })
    await addDoc({ title: 'Rejected', content: secret, emb: axis(20), approval: 'rejected' })
    await addDoc({ title: 'Internal', content: secret, emb: axis(20), approval: 'pending', rights: 'internal_only' })
    await addDoc({ title: 'Failed', content: secret, emb: axis(20), status: 'failed' })
    await addDoc({ title: 'Old version', content: secret, emb: axis(20), version: 1, currentVersion: 2 })
    const del = await addDoc({ title: 'Deleted', content: secret, emb: axis(20) })
    await db.query(`update knowledge_documents set deleted_at = now() where id = $1`, [del])
    expect(await match('zebracorn', axis(20))).toEqual([])
  })

  it('refuses to approve internal-only documents', async () => {
    await expect(
      db.query(`insert into knowledge_documents (title, source_type, usage_rights, approval_status) values ('x','file','internal_only','approved')`),
    ).rejects.toThrow(/internal_never_commercial/)
  })

  it('requires a license note before approving restricted or licensed research', async () => {
    await expect(
      db.query(`insert into knowledge_documents (title, source_type, usage_rights, approval_status) values ('x','file','restricted','approved')`),
    ).rejects.toThrow(/licensed_needs_note/)
    await db.query(
      `insert into knowledge_documents (title, source_type, usage_rights, approval_status, license_note) values ('x','file','restricted','approved','Written permission on file')`,
    )
  })

  it('searches approved benchmarks only and sums monthly research spend', async () => {
    await db.query(
      `insert into benchmarks (metric, value, unit, industry, publisher, published_label, usage_rights, approval_status)
       values ('Email open rate', 21.5, 'percent', 'Logistics', 'Example', '2026', 'public', 'approved'),
              ('Email click rate', 2.1, 'percent', 'Logistics', 'Example', '2026', 'public', 'pending')`,
    )
    const r = await db.query<{ metric: string }>(`select metric from search_benchmarks('email')`)
    expect(r.rows.map((x) => x.metric)).toEqual(['Email open rate'])

    await db.query(`insert into research_runs (provider, searches, estimated_cost_usd, status) values ('anthropic', 3, 0.03, 'ok'), ('openai', 2, 0.02, 'ok')`)
    const s = await db.query<{ total: string }>(`select research_spend_this_month() as total`)
    expect(Number(s.rows[0].total)).toBeCloseTo(0.05)
  })
})
