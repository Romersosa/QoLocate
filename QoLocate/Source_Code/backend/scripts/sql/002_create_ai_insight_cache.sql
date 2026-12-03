-- AI insight cache: memoizes LLM responses so repeat views are instant.
-- Run manually in the Supabase SQL editor (this repo has no migration
-- tooling — schema changes are applied by hand, same as `cities`/`qol_scores`).

-- The key is a hash of the exact prompt sent to the model, which already
-- encodes everything the answer depends on: the city, its QoL scores, its
-- indicators, the approved resident comments, and (for recommendations) the
-- reader's profile. So invalidation is automatic — rerunning the score
-- pipeline or approving a comment changes the prompt, which changes the hash,
-- which misses the cache and regenerates. Superseded rows are simply never
-- read again.
create table if not exists ai_insight_cache (
    prompt_hash text primary key,   -- sha256 of model + max_tokens + prompt
    model text not null,
    content text not null,
    created_at timestamptz not null default now()
);

create index if not exists idx_ai_insight_cache_created_at on ai_insight_cache(created_at);

-- Orphaned rows are a few KB of text each and cost nothing to keep, but to
-- reclaim space after many pipeline runs:
--   delete from ai_insight_cache where created_at < now() - interval '90 days';
