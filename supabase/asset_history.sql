-- Run this in Supabase SQL Editor to enable MF projection history tracking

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

create index if not exists idx_asset_history_asset_id on public.asset_history(asset_id);
create index if not exists idx_asset_history_user_id on public.asset_history(user_id);
create index if not exists idx_asset_history_recorded_at on public.asset_history(recorded_at);

alter table public.asset_history enable row level security;

create policy "Users can view own asset history"
  on public.asset_history for select
  using (auth.uid() = user_id);

create policy "Users can insert own asset history"
  on public.asset_history for insert
  with check (auth.uid() = user_id);

create policy "Users can delete own asset history"
  on public.asset_history for delete
  using (auth.uid() = user_id);
