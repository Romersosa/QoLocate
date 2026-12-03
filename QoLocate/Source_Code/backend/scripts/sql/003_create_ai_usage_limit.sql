-- Per-account, per-day cap on AI generations, to bound spend during testing.
-- Run manually in the Supabase SQL editor (this repo has no migration tooling).

-- Only real model calls are counted. A cache hit costs nothing and is never
-- counted, so a fully pre-warmed app can serve insights all day at zero usage.
-- Requests without a valid token share the 'anonymous' bucket.
create table if not exists ai_usage_daily (
    day date not null,
    user_key text not null,          -- users.id, or 'anonymous'
    generations integer not null default 0,
    updated_at timestamptz not null default now(),
    primary key (day, user_key)
);

-- Atomically claim one generation against this account's daily budget.
-- Returns the new count, or -1 if the limit has already been reached.
-- `for update` holds a row lock so concurrent requests cannot overshoot.
create or replace function claim_ai_generation(p_user_key text, p_limit int)
returns int
language plpgsql
as $$
declare
    cur int;
begin
    insert into ai_usage_daily (day, user_key, generations)
    values (current_date, p_user_key, 0)
    on conflict (day, user_key) do nothing;

    select generations into cur
    from ai_usage_daily
    where day = current_date and user_key = p_user_key
    for update;

    if cur >= p_limit then
        return -1;
    end if;

    update ai_usage_daily
    set generations = cur + 1, updated_at = now()
    where day = current_date and user_key = p_user_key;

    return cur + 1;
end;
$$;

-- Inspect or reset usage:
--   select * from ai_usage_daily where day = current_date order by generations desc;
--   delete from ai_usage_daily where day = current_date;
