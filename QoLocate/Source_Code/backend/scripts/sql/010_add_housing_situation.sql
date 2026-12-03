-- Housing situation for the budget-first recommendation (panel revision, Nov 2026).
-- Run manually in the Supabase SQL editor (this repo has no migration tooling).
--
--   housing_status        'renting'  : renting or planning to rent (default behaviour)
--                         'own'      : owns a fully paid home in home_city
--                         'mortgage' : paying a home loan on a home in home_city
--                         'family'   : lives rent-free with family/relatives in home_city
--   home_city             the city of that home; it is left out of the
--                         recommendations, which answer "where should we move?"
--   monthly_amortization  PHP per month, only for 'mortgage'; the loan is still
--                         paid after moving, so it is added to every city's budget
alter table public.user_preferences
  add column if not exists housing_status text
    check (housing_status in ('renting', 'own', 'mortgage', 'family')),
  add column if not exists home_city text,
  add column if not exists monthly_amortization numeric
    check (monthly_amortization is null or monthly_amortization >= 0);
