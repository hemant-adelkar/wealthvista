-- Run in Supabase SQL Editor
-- LIC / insurance premium frequency and amount

alter table public.assets add column if not exists premium_frequency text;
alter table public.assets add column if not exists premium_amount numeric default 0;

comment on column public.assets.premium_frequency is 'LIC premium cadence: monthly, quarterly, half_yearly, yearly, one_time';
comment on column public.assets.premium_amount is 'Premium per payment (or lump sum when one_time)';
