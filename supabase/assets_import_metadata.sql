-- Run in Supabase SQL Editor after assets_mf_scheme.sql
-- Tracks how each asset was added (manual vs future imports)

alter table public.assets add column if not exists source text default 'manual';
alter table public.assets add column if not exists external_id text;
alter table public.assets add column if not exists last_synced_at timestamptz;

create index if not exists idx_assets_external_id on public.assets(user_id, external_id);

comment on column public.assets.source is 'manual | mf_central | account_aggregator | epfo';
