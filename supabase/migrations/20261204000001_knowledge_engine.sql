-- mark-it ai knowledge engine. Supabase Postgres + pgvector.
-- Every table has RLS enabled and NO policies for anon/authenticated:
-- only server functions using the service role can read or write.

create extension if not exists vector;

create type usage_rights as enum ('public', 'licensed_commercial', 'internal_only', 'restricted');
create type approval_status as enum ('pending', 'approved', 'rejected');
create type ingestion_status as enum ('queued', 'parsing', 'embedding', 'indexed', 'failed');
create type source_type as enum ('file', 'url', 'drive');

create table knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  publisher text,
  authors text[] not null default '{}',
  source_type source_type not null,
  source_url text,
  storage_path text,
  drive_file_id text,
  mime_type text,
  category text,
  tags text[] not null default '{}',
  industry text,
  geography text,
  company_size text,
  sample text,
  methodology text,
  published_on date,
  published_label text,               -- as stated by the source, e.g. '2025' or 'March 2026'
  usage_rights usage_rights not null default 'restricted',
  license_note text,
  approval_status approval_status not null default 'pending',
  approved_by uuid,
  approved_at timestamptz,
  rejected_reason text,
  status ingestion_status not null default 'queued',
  error text,
  current_version int not null default 0,
  content_hash text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- Approval rules enforced in the database, not only the UI.
  constraint internal_never_commercial check (not (approval_status = 'approved' and usage_rights = 'internal_only')),
  constraint licensed_needs_note check (
    not (approval_status = 'approved' and usage_rights in ('restricted', 'licensed_commercial') and coalesce(btrim(license_note), '') = '')
  )
);
create unique index knowledge_documents_source_url_key on knowledge_documents (source_url) where source_url is not null and deleted_at is null;
create unique index knowledge_documents_drive_key on knowledge_documents (drive_file_id) where drive_file_id is not null and deleted_at is null;
create index knowledge_documents_hash_idx on knowledge_documents (content_hash);

create table document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references knowledge_documents (id) on delete cascade,
  version int not null,
  content_hash text not null,
  storage_path text,
  byte_size bigint,
  char_count int,
  chunk_count int,
  created_at timestamptz not null default now(),
  unique (document_id, version)
);

create table knowledge_chunks (
  id bigint generated always as identity primary key,
  document_id uuid not null references knowledge_documents (id) on delete cascade,
  version int not null,
  chunk_index int not null,
  content text not null,
  token_count int,
  embedding vector(1536),
  embedding_model text,
  metadata jsonb not null default '{}',
  fts tsvector generated always as (to_tsvector('english', content)) stored,
  unique (document_id, version, chunk_index)
);
create index knowledge_chunks_embedding_idx on knowledge_chunks using hnsw (embedding vector_cosine_ops);
create index knowledge_chunks_fts_idx on knowledge_chunks using gin (fts);
create index knowledge_chunks_doc_idx on knowledge_chunks (document_id, version);

create table ingestion_jobs (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references knowledge_documents (id) on delete cascade,
  kind text not null check (kind in ('ingest', 'reindex')),
  status ingestion_status not null default 'queued',
  attempts int not null default 0,
  error text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index ingestion_jobs_status_idx on ingestion_jobs (status, created_at);

create table benchmarks (
  id uuid primary key default gen_random_uuid(),
  metric text not null,
  value numeric not null,
  unit text not null check (unit in ('currency', 'percent', 'count', 'ratio', 'months', 'days')),
  currency text,
  period text,
  geography text,
  industry text,
  company_size text,
  sample text,
  methodology text,
  source_document_id uuid references knowledge_documents (id) on delete set null,
  source_url text,
  publisher text not null,
  published_label text not null,
  usage_rights usage_rights not null default 'restricted',
  license_note text,
  approval_status approval_status not null default 'pending',
  notes text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  fts tsvector generated always as (
    to_tsvector('english', coalesce(metric, '') || ' ' || coalesce(industry, '') || ' ' || coalesce(geography, '') || ' ' || coalesce(company_size, ''))
  ) stored,
  constraint benchmark_internal_never_commercial check (not (approval_status = 'approved' and usage_rights = 'internal_only'))
);
create index benchmarks_fts_idx on benchmarks using gin (fts);

create table admin_users (
  user_id uuid primary key,          -- auth.users.id
  email text not null unique,
  role text not null default 'admin' check (role in ('admin', 'editor')),
  created_at timestamptz not null default now()
);

create table research_runs (
  id uuid primary key default gen_random_uuid(),
  conversation_id text,
  answer_id text,
  provider text not null,
  model text,
  searches int not null default 0,
  input_tokens int,
  output_tokens int,
  estimated_cost_usd numeric,
  provider_cost_usd numeric,          -- filled later from provider billing; never inferred
  citations int not null default 0,
  status text not null,
  created_at timestamptz not null default now()
);
create index research_runs_month_idx on research_runs (created_at);

create table answer_events (
  id uuid primary key default gen_random_uuid(),
  conversation_id text,
  answer_id text,
  subject_key text,                   -- salted hash, not identity
  plan text,
  mode text,
  provider text,
  model text,
  status text not null,
  latency_ms int,
  knowledge_hits int not null default 0,
  web_searches int not null default 0,
  citations int not null default 0,
  input_tokens int,
  output_tokens int,
  cached_tokens int,
  estimated_cost_usd numeric,
  created_at timestamptz not null default now()
);

create table feedback (
  id uuid primary key default gen_random_uuid(),
  answer_id text not null,
  conversation_id text,
  rating smallint not null check (rating between 1 and 5),
  reason text check (reason in ('inaccurate', 'not_specific', 'missing_sources', 'too_long', 'other')),
  subject_key text,
  created_at timestamptz not null default now()
);

create table knowledge_gaps (
  id uuid primary key default gen_random_uuid(),
  topic text not null,                -- redacted topic label, never the raw question by default
  reason text not null check (reason in ('no_knowledge', 'low_rating')),
  answer_id text,
  conversation_id text,
  question_redacted text,             -- only when the user opted in to improvement sharing
  created_at timestamptz not null default now()
);

create view knowledge_gaps_summary as
  select lower(topic) as topic, count(*) as occurrences,
         count(*) filter (where reason = 'low_rating') as low_ratings,
         count(*) filter (where reason = 'no_knowledge') as no_knowledge,
         max(created_at) as last_seen
  from knowledge_gaps group by lower(topic) order by occurrences desc;

-- Only documents that are indexed, approved and commercially usable, at their current version.
create view retrievable_documents as
  select d.* from knowledge_documents d
  where d.deleted_at is null
    and d.status = 'indexed'
    and d.approval_status = 'approved'
    and d.usage_rights <> 'internal_only';

-- Hybrid retrieval: vector + keyword, fused with Reciprocal Rank Fusion.
create or replace function match_knowledge(
  query_embedding vector(1536),
  query_text text,
  match_count int default 8,
  filter_category text default null,
  rrf_k int default 60,
  min_similarity double precision default 0.25
)
returns table (
  chunk_id bigint, document_id uuid, content text, score double precision,
  vector_rank int, keyword_rank int,
  title text, publisher text, source_url text, published_label text,
  industry text, geography text, company_size text, sample text, methodology text,
  usage_rights usage_rights
)
language sql stable
as $$
  with eligible as (
    select c.* from knowledge_chunks c
    join retrievable_documents d on d.id = c.document_id and d.current_version = c.version
    where filter_category is null or d.category = filter_category
  ),
  semantic as (
    select id, row_number() over (order by embedding <=> query_embedding) as r
    from eligible where embedding is not null and query_embedding is not null
      and 1 - (embedding <=> query_embedding) >= min_similarity
    order by embedding <=> query_embedding limit match_count * 4
  ),
  keyword as (
    select id, row_number() over (order by ts_rank_cd(fts, websearch_to_tsquery('english', query_text)) desc) as r
    from eligible where query_text is not null and fts @@ websearch_to_tsquery('english', query_text)
    order by ts_rank_cd(fts, websearch_to_tsquery('english', query_text)) desc limit match_count * 4
  ),
  fused as (
    select coalesce(s.id, k.id) as id,
           coalesce(1.0 / (rrf_k + s.r), 0) + coalesce(1.0 / (rrf_k + k.r), 0) as score,
           s.r::int as vector_rank, k.r::int as keyword_rank
    from semantic s full outer join keyword k on s.id = k.id
  )
  select c.id, c.document_id, c.content, f.score, f.vector_rank, f.keyword_rank,
         d.title, d.publisher, d.source_url, d.published_label,
         d.industry, d.geography, d.company_size, d.sample, d.methodology, d.usage_rights
  from fused f
  join knowledge_chunks c on c.id = f.id
  join knowledge_documents d on d.id = c.document_id
  order by f.score desc
  limit match_count;
$$;

-- RLS: on everywhere, no public policies. The service role bypasses RLS.
alter table knowledge_documents enable row level security;
alter table document_versions enable row level security;
alter table knowledge_chunks enable row level security;
alter table ingestion_jobs enable row level security;
alter table benchmarks enable row level security;
alter table admin_users enable row level security;
alter table research_runs enable row level security;
alter table answer_events enable row level security;
alter table feedback enable row level security;
alter table knowledge_gaps enable row level security;
