-- WealthVista — complete database schema
-- Run once in Supabase SQL Editor (safe to re-run: uses IF NOT EXISTS / IF NOT EXISTS columns)
--
-- Fresh project: paste this entire file and click Run.
-- Existing project: re-running only applies missing tables/columns/policies.

-- =============================================================================
-- 1. Core tables
-- =============================================================================

create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null,
  value numeric not null default 0,
  notes text default '',
  monthly_sip numeric default 0,
  units numeric default 0,
  nav numeric default 0,
  avg_nav numeric default 0,
  value_is_manual boolean default false,
  quantity numeric default 0,
  buy_price numeric default 0,
  total_invested numeric,
  employer_contribution numeric default 0,
  yearly_contribution numeric default 0,
  interest_rate numeric default 0,
  maturity_date date,
  purchase_price numeric default 0,
  purchase_date date,
  loan_amount numeric default 0,
  loan_outstanding numeric,
  emi_paid_total numeric default 0,
  acquisition_costs_total numeric default 0,
  maintenance_paid_total numeric default 0,
  rent_received_total numeric default 0,
  grams numeric default 0,
  scheme_code integer,
  scheme_name text,
  mf_mode text,
  stock_symbol text,
  source text default 'manual',
  external_id text,
  last_synced_at timestamptz,
  premium_frequency text,
  premium_amount numeric default 0,
  quarterly_contribution numeric default 0,
  sum_assured numeric default 0,
  policy_term_years integer,
  premium_payment_term_years integer,
  created_at timestamptz default now()
);

create table if not exists public.liabilities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null,
  amount numeric not null default 0,
  interest_rate numeric default 0,
  notes text default '',
  created_at timestamptz default now()
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  category text not null default 'Other',
  target_amount numeric not null default 0,
  current_amount numeric default 0,
  target_date date,
  recurrence text not null default 'none',
  recurrence_start date,
  created_at timestamptz default now()
);

-- =============================================================================
-- 2. User profiles (PAN, mobile — MF Central / AA)
-- =============================================================================

create table if not exists public.user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  mobile text,
  pan text,
  pan_verified_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists user_profiles_updated_at on public.user_profiles;
create trigger user_profiles_updated_at
  before update on public.user_profiles
  for each row execute function public.handle_updated_at();

-- =============================================================================
-- 3. Asset history (projections / NAV tracking)
-- =============================================================================

create table if not exists public.asset_history (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  value numeric not null,
  nav numeric,
  units numeric,
  monthly_sip numeric,
  recorded_at timestamptz not null default now()
);

-- =============================================================================
-- 4. Goal ↔ asset allocations
-- =============================================================================

create table if not exists public.goal_asset_allocations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null references public.goals(id) on delete cascade,
  asset_id uuid not null references public.assets(id) on delete cascade,
  allocation_pct numeric(5, 2) not null default 100
    check (allocation_pct > 0 and allocation_pct <= 100),
  effective_from date,
  effective_until date,
  created_at timestamptz default now(),
  unique (goal_id, asset_id)
);

-- =============================================================================
-- 5. Incremental columns (existing DBs created before full schema)
-- =============================================================================

alter table public.assets add column if not exists scheme_code integer;
alter table public.assets add column if not exists scheme_name text;
alter table public.assets add column if not exists avg_nav numeric;
alter table public.assets add column if not exists value_is_manual boolean default false;
alter table public.assets add column if not exists stock_symbol text;
alter table public.assets add column if not exists total_invested numeric;
alter table public.assets add column if not exists mf_mode text;
alter table public.assets add column if not exists purchase_date date;
alter table public.assets add column if not exists emi_paid_total numeric default 0;
alter table public.assets add column if not exists maintenance_paid_total numeric default 0;
alter table public.assets add column if not exists rent_received_total numeric default 0;
alter table public.assets add column if not exists loan_amount numeric default 0;
alter table public.assets add column if not exists loan_outstanding numeric;
alter table public.assets add column if not exists acquisition_costs_total numeric default 0;
alter table public.assets add column if not exists source text default 'manual';
alter table public.assets add column if not exists external_id text;
alter table public.assets add column if not exists last_synced_at timestamptz;
alter table public.assets add column if not exists premium_frequency text;
alter table public.assets add column if not exists premium_amount numeric default 0;
alter table public.assets add column if not exists quarterly_contribution numeric default 0;
alter table public.assets add column if not exists sum_assured numeric default 0;
alter table public.assets add column if not exists policy_term_years integer;
alter table public.assets add column if not exists premium_payment_term_years integer;

alter table public.goals add column if not exists recurrence text not null default 'none';
alter table public.goals add column if not exists recurrence_start date;

alter table public.goal_asset_allocations add column if not exists effective_from date;
alter table public.goal_asset_allocations add column if not exists effective_until date;

-- Goals recurrence check (add only if missing)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'goals_recurrence_check'
      and conrelid = 'public.goals'::regclass
  ) then
    alter table public.goals
      add constraint goals_recurrence_check
      check (recurrence in ('none', 'monthly', 'quarterly', 'yearly'));
  end if;
end $$;

-- =============================================================================
-- 6. Indexes
-- =============================================================================

create index if not exists idx_assets_user_id on public.assets(user_id);
create index if not exists idx_assets_scheme_code on public.assets(scheme_code);
create index if not exists idx_assets_stock_symbol on public.assets(stock_symbol);
create index if not exists idx_assets_external_id on public.assets(user_id, external_id);
create index if not exists idx_liabilities_user_id on public.liabilities(user_id);
create index if not exists idx_goals_user_id on public.goals(user_id);
create index if not exists idx_asset_history_asset_id on public.asset_history(asset_id);
create index if not exists idx_asset_history_user_id on public.asset_history(user_id);
create index if not exists idx_asset_history_recorded_at on public.asset_history(recorded_at);
create index if not exists idx_goal_alloc_goal on public.goal_asset_allocations(goal_id);
create index if not exists idx_goal_alloc_asset on public.goal_asset_allocations(asset_id);
create index if not exists idx_goal_alloc_user on public.goal_asset_allocations(user_id);
create index if not exists idx_goal_alloc_dates on public.goal_asset_allocations(asset_id, effective_from, effective_until);

-- =============================================================================
-- 7. Row-level security
-- =============================================================================

alter table public.assets enable row level security;
alter table public.liabilities enable row level security;
alter table public.goals enable row level security;
alter table public.user_profiles enable row level security;
alter table public.asset_history enable row level security;
alter table public.goal_asset_allocations enable row level security;

drop policy if exists "Users manage own assets" on public.assets;
create policy "Users manage own assets" on public.assets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own liabilities" on public.liabilities;
create policy "Users manage own liabilities" on public.liabilities
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own goals" on public.goals;
create policy "Users manage own goals" on public.goals
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own profile" on public.user_profiles;
create policy "Users manage own profile" on public.user_profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Users can view own asset history" on public.asset_history;
create policy "Users can view own asset history" on public.asset_history
  for select using (auth.uid() = user_id);

drop policy if exists "Users can insert own asset history" on public.asset_history;
create policy "Users can insert own asset history" on public.asset_history
  for insert with check (auth.uid() = user_id);

drop policy if exists "Users can delete own asset history" on public.asset_history;
create policy "Users can delete own asset history" on public.asset_history
  for delete using (auth.uid() = user_id);

drop policy if exists "Users manage own goal allocations" on public.goal_asset_allocations;
create policy "Users manage own goal allocations" on public.goal_asset_allocations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- =============================================================================
-- 8. Column comments
-- =============================================================================

comment on column public.assets.avg_nav is 'Average NAV at purchase (user-entered)';
comment on column public.assets.nav is 'Current market NAV or price (auto when linked)';
comment on column public.assets.stock_symbol is 'Market symbol e.g. RELIANCE.NS, GOLD';
comment on column public.assets.total_invested is 'Broker-reported total invested';
comment on column public.assets.mf_mode is 'Mutual fund mode: lump_sum, sip, or both';
comment on column public.assets.purchase_date is 'Purchase / policy start date';
comment on column public.assets.emi_paid_total is 'Cumulative home loan EMI paid';
comment on column public.assets.maintenance_paid_total is 'Cumulative maintenance paid';
comment on column public.assets.rent_received_total is 'Cumulative rent received';
comment on column public.assets.loan_amount is 'Original home loan amount';
comment on column public.assets.loan_outstanding is 'Remaining loan principal';
comment on column public.assets.acquisition_costs_total is 'Stamp duty, registration, broker, etc.';
comment on column public.assets.source is 'manual | mf_central | account_aggregator | epfo';
comment on column public.assets.premium_frequency is 'LIC: monthly, quarterly, half_yearly, yearly, one_time';
comment on column public.assets.premium_amount is 'LIC premium per payment';
comment on column public.assets.quarterly_contribution is 'Legacy LIC quarterly premium';
comment on column public.assets.sum_assured is 'LIC base sum assured';
comment on column public.assets.policy_term_years is 'LIC total policy term (years)';
comment on column public.assets.premium_payment_term_years is 'LIC premium paying term (years)';
comment on column public.goals.recurrence is 'none | monthly | quarterly | yearly';
comment on column public.goals.recurrence_start is 'Anchor date for recurring goal periods';
comment on table public.goal_asset_allocations is 'Asset value × allocation_pct counts toward goal progress';
