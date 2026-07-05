-- Run in Supabase SQL Editor
-- LIC / insurance policies with quarterly premium

alter table public.assets add column if not exists quarterly_contribution numeric default 0;

comment on column public.assets.quarterly_contribution is 'Quarterly premium for LIC / recurring insurance policies';
