-- Persistent workspace: configurable prompts, customer accounts and context,
-- strategy projects that carry work across Research it, Challenge it, Model it
-- and Build it, conversations and messages, and reviewable memory.
-- Same security model as the knowledge engine: RLS on, no anon/authenticated
-- policies. Server functions use the secret key and enforce ownership.

create type alfie_mode as enum ('research', 'challenge', 'model', 'build', 'general');
create type prompt_kind as enum ('mode', 'starter', 'library', 'instruction');
create type record_status as enum ('draft', 'active', 'retired');

-- Configurable prompts. Versioned; one active version per key. The private
-- core system prompt stays in ALFIE_SYSTEM_PROMPT and is never stored here.
create table prompt_templates (
  id uuid primary key default gen_random_uuid(),
  key text not null check (key ~ '^[a-z0-9][a-z0-9_.-]{1,80}$'),
  kind prompt_kind not null,
  mode alfie_mode,
  title text not null,
  body text not null check (length(body) <= 20000),
  sort_order int not null default 0,
  version int not null default 1,
  status record_status not null default 'draft',
  notes text,
  created_by uuid,
  activated_by uuid,
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (key, version)
);
create unique index prompt_templates_one_active on prompt_templates (key) where status = 'active';

-- Customer accounts (Phase Three accounts). Members are Supabase Auth users.
create table customer_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plan text not null default 'free',
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table account_members (
  account_id uuid not null references customer_accounts (id) on delete cascade,
  user_id uuid not null,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (account_id, user_id)
);
create index account_members_user_idx on account_members (user_id);

-- What Alfie should know about the customer's business. Entered by the customer.
create table customer_context (
  account_id uuid primary key references customer_accounts (id) on delete cascade,
  company_name text,
  industry text,
  geography text,
  company_size text,
  business_model text,
  objectives jsonb not null default '[]',
  kpis jsonb not null default '[]',
  constraints jsonb not null default '[]',
  competitors jsonb not null default '[]',
  budget_notes text,
  notes text,
  -- Off by default: whether redacted questions may be used to improve the library.
  share_for_improvement boolean not null default false,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

-- A strategy project carries one piece of work through the four stages.
create table strategy_projects (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references customer_accounts (id) on delete cascade,
  title text not null,
  objective text,
  current_mode alfie_mode not null default 'research',
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  deleted_at timestamptz
);
create index strategy_projects_account_idx on strategy_projects (account_id, updated_at desc);

create table conversations (
  id uuid primary key default gen_random_uuid(),
  account_id uuid references customer_accounts (id) on delete cascade,
  user_id uuid,
  subject_key text,                    -- anonymous visitor hash, when there is no account
  client_id text,                      -- the browser's existing conversation ID, preserved
  project_id uuid references strategy_projects (id) on delete set null,
  mode alfie_mode not null default 'general',
  title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint conversation_owner check (account_id is not null or subject_key is not null)
);
create index conversations_account_idx on conversations (account_id, updated_at desc);
create index conversations_project_idx on conversations (project_id, updated_at desc);
create unique index conversations_client_idx on conversations (coalesce(account_id::text, subject_key), client_id) where client_id is not null;

create table conversation_messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  mode alfie_mode not null default 'general',
  question text,                       -- user turns
  answer jsonb,                        -- assistant turns: blocks, sources, provenance
  answer_id text,
  created_at timestamptz not null default now(),
  constraint message_shape check ((role = 'user' and question is not null) or (role = 'assistant' and answer is not null))
);
create index conversation_messages_conv_idx on conversation_messages (conversation_id, id);

-- Memory Alfie can reuse across stages and conversations. Alfie may propose an
-- item; only items the customer confirmed (or entered) are used in answers.
create table memory_items (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references customer_accounts (id) on delete cascade,
  project_id uuid references strategy_projects (id) on delete cascade,
  mode alfie_mode,                     -- null: applies to every stage
  kind text not null check (kind in ('fact', 'preference', 'decision', 'assumption', 'metric')),
  content text not null check (length(content) <= 2000),
  source text not null check (source in ('customer', 'alfie')),
  status text not null default 'proposed' check (status in ('proposed', 'confirmed', 'dismissed')),
  source_conversation_id uuid references conversations (id) on delete set null,
  expires_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint customer_items_confirmed check (source = 'alfie' or status <> 'proposed')
);
create index memory_items_account_idx on memory_items (account_id, project_id, status);

-- Memory usable in an answer: confirmed, not expired, not deleted.
create view usable_memory as
  select * from memory_items
  where status = 'confirmed' and deleted_at is null and (expires_at is null or expires_at > now());

-- Hard-delete soft-deleted customer data after the retention window.
create or replace function purge_deleted_workspace(retention_days int default 30)
returns void language sql as $$
  delete from memory_items where deleted_at < now() - make_interval(days => retention_days);
  delete from conversations where deleted_at < now() - make_interval(days => retention_days);
  delete from strategy_projects where deleted_at < now() - make_interval(days => retention_days);
  delete from customer_accounts where deleted_at < now() - make_interval(days => retention_days);
$$;

alter table prompt_templates enable row level security;
alter table customer_accounts enable row level security;
alter table account_members enable row level security;
alter table customer_context enable row level security;
alter table strategy_projects enable row level security;
alter table conversations enable row level security;
alter table conversation_messages enable row level security;
alter table memory_items enable row level security;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on prompt_templates, customer_accounts, account_members, customer_context, strategy_projects,
      conversations, conversation_messages, memory_items, usable_memory from anon, authenticated;
    revoke execute on function purge_deleted_workspace(int) from anon, authenticated;
  end if;
end $$;

-- Views run with the caller's rights, so RLS applies through them too.
alter view usable_memory set (security_invoker = true);
alter view retrievable_documents set (security_invoker = true);
alter view knowledge_gaps_summary set (security_invoker = true);
