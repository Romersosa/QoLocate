-- Explore Areas feature: barangay-level rent + POI data.
-- Run manually in the Supabase SQL editor (this repo has no migration
-- tooling — schema changes are applied by hand, same as `cities`/`qol_scores`).

create extension if not exists pgcrypto;

-- One row per barangay (sub-city administrative division).
create table if not exists barangays (
    id uuid primary key default gen_random_uuid(),
    city_id uuid not null references cities(id) on delete cascade,
    name text not null,
    latitude numeric not null,
    longitude numeric not null,
    population integer,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (city_id, name)
);

create index if not exists idx_barangays_city_id on barangays(city_id);

-- Admin-curated rent ranges, one row per housing type per barangay.
create table if not exists barangay_rent (
    id uuid primary key default gen_random_uuid(),
    barangay_id uuid not null references barangays(id) on delete cascade,
    housing_type text not null check (housing_type in ('studio', '1br', '2br', '3br', 'house_lot')),
    rent_min_php integer not null,
    rent_max_php integer not null,
    updated_by uuid references users(id),
    updated_at timestamptz not null default now(),
    unique (barangay_id, housing_type)
);

create index if not exists idx_barangay_rent_barangay_id on barangay_rent(barangay_id);

-- Google Places Nearby Search results, refreshed only via the admin
-- pipeline (never on a user-facing request path) to keep API spend bounded.
create table if not exists barangay_poi_cache (
    id uuid primary key default gen_random_uuid(),
    barangay_id uuid not null references barangays(id) on delete cascade,
    places_type text not null,      -- e.g. 'hospital', 'school', 'supermarket'
    poi_data jsonb not null default '[]'::jsonb,
    fetched_at timestamptz not null default now(),
    unique (barangay_id, places_type)
);

create index if not exists idx_barangay_poi_cache_barangay_id on barangay_poi_cache(barangay_id);
