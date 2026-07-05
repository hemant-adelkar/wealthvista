-- Run in Supabase SQL Editor to link MF assets to market scheme codes

alter table public.assets add column if not exists scheme_code integer;
alter table public.assets add column if not exists scheme_name text;

create index if not exists idx_assets_scheme_code on public.assets(scheme_code);
