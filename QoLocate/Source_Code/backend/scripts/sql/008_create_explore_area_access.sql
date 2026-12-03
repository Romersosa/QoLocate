-- Free-tier Explore Areas access (System Sustainability Plan follow-up).
-- Run manually in the Supabase SQL editor (this repo has no migration tooling).
--
-- Explore Areas is a Premium feature, with two free exceptions:
--   1. the user's matched city — computed on the server from the saved
--      profile (ai_service.rank_cities), never stored, so it follows the
--      match when the profile changes;
--   2. one free unlock per account: the user picks one city and keeps
--      Explore Areas access to it permanently. The token is spent once and
--      never refilled.
-- Only the token needs storing; a row exists once the user has spent it.

create table if not exists explore_area_access (
    user_id uuid primary key references users(id) on delete cascade,
    token_city_id uuid not null references cities(id) on delete cascade,
    token_redeemed_at timestamptz not null default now()
);

alter table explore_area_access enable row level security;
