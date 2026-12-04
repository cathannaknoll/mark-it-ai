-- Approved benchmarks only, keyword search with context filters.
create or replace function search_benchmarks(query_text text, match_count int default 6, filter_industry text default null)
returns setof benchmarks
language sql stable
as $$
  select b.* from benchmarks b
  where b.approval_status = 'approved'
    and b.usage_rights <> 'internal_only'
    and (filter_industry is null or b.industry ilike filter_industry)
    and b.fts @@ websearch_to_tsquery('english', query_text)
  order by ts_rank_cd(b.fts, websearch_to_tsquery('english', query_text)) desc
  limit match_count;
$$;

-- Monthly research spend, for the budget ceiling.
create or replace function research_spend_this_month()
returns numeric language sql stable as $$
  select coalesce(sum(coalesce(provider_cost_usd, estimated_cost_usd)), 0)
  from research_runs where created_at >= date_trunc('month', now());
$$;

-- Supabase hardening: functions are callable by the service role only.
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke execute on function match_knowledge(vector, text, int, text, int, double precision) from anon, authenticated;
    revoke execute on function search_benchmarks(text, int, text) from anon, authenticated;
    revoke execute on function research_spend_this_month() from anon, authenticated;
    revoke select on knowledge_gaps_summary, retrievable_documents from anon, authenticated;
  end if;
end $$;
