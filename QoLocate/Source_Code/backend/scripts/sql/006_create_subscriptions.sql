-- Premium subscriptions (System Sustainability Plan) and saved shortlists.
-- Run manually in the Supabase SQL editor (this repo has no migration tooling).
--
-- Premium is a prepaid 30-day pass bought through PayMongo's hosted checkout
-- (test mode / sandbox during the study), or granted by an admin. A user is
-- Premium while any 'paid' row has expires_at in the future.

create extension if not exists pgcrypto;

create table if not exists subscriptions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users(id) on delete cascade,
    status text not null default 'pending'
        check (status in ('pending', 'paid', 'failed')),
    source text not null default 'paymongo'
        check (source in ('paymongo', 'admin')),
    amount_php integer not null default 0,
    paymongo_checkout_id text unique,
    paymongo_payment_id text,
    payment_method text,                 -- gcash, paymaya, card, ...
    starts_at timestamptz,
    expires_at timestamptz,
    granted_by uuid references users(id),  -- admin who granted it (source = 'admin')
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_subscriptions_user_expiry on subscriptions(user_id, expires_at desc);

-- Mark a pending subscription paid and give it its 30-day window, atomically.
-- Called by both the PayMongo webhook and the app's verify-on-return, which
-- can race: the row lock plus the status check make the second call a no-op,
-- and the per-user advisory lock stops two different payments from computing
-- the same start date. A pass bought while still Premium starts when the
-- current one ends, so renewing early never loses days.
-- Returns the subscription's expires_at (unchanged if it was already paid).
create or replace function activate_subscription(
    p_subscription_id uuid,
    p_payment_id text,
    p_payment_method text,
    p_days int
)
returns timestamptz
language plpgsql
as $$
declare
    sub subscriptions%rowtype;
    start_at timestamptz;
begin
    select * into sub from subscriptions where id = p_subscription_id for update;
    if not found then
        raise exception 'subscription % not found', p_subscription_id;
    end if;
    if sub.status = 'paid' then
        return sub.expires_at;
    end if;

    perform pg_advisory_xact_lock(hashtext(sub.user_id::text));

    select greatest(now(), coalesce(max(expires_at), now())) into start_at
    from subscriptions
    where user_id = sub.user_id and status = 'paid';

    update subscriptions
    set status = 'paid',
        paymongo_payment_id = coalesce(p_payment_id, paymongo_payment_id),
        payment_method = coalesce(p_payment_method, payment_method),
        starts_at = start_at,
        expires_at = start_at + make_interval(days => p_days),
        updated_at = now()
    where id = p_subscription_id;

    return start_at + make_interval(days => p_days);
end;
$$;

-- Saved shortlists (Premium): cities and barangays a user wants to revisit.
create table if not exists saved_shortlists (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references users(id) on delete cascade,
    item_type text not null check (item_type in ('city', 'barangay')),
    item_id uuid not null,
    created_at timestamptz not null default now(),
    unique (user_id, item_type, item_id)
);

create index if not exists idx_saved_shortlists_user on saved_shortlists(user_id);

-- The backend reads and writes these tables with the service key, which
-- bypasses RLS. Enabling RLS with no policies keeps payment records
-- unreadable through the public anon key.
alter table subscriptions enable row level security;
alter table saved_shortlists enable row level security;

-- Inspect:
--   select s.*, u.email from subscriptions s join users u on u.id = s.user_id order by s.created_at desc;
--   select * from saved_shortlists order by created_at desc;
