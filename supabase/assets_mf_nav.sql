-- Run in Supabase SQL Editor
-- avg_nav = average purchase NAV; nav column = current market NAV

alter table public.assets add column if not exists avg_nav numeric;
alter table public.assets add column if not exists value_is_manual boolean default false;

comment on column public.assets.avg_nav is 'Average NAV at purchase (user-entered)';
comment on column public.assets.nav is 'Current market NAV (auto when scheme linked)';
