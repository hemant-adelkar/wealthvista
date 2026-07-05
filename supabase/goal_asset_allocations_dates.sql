-- Run in Supabase SQL Editor (after goal_asset_allocations.sql)
-- Time-based allocation: same asset can fund Goal1 until 2028, then Goal2 until 2030, etc.

alter table public.goal_asset_allocations
  add column if not exists effective_from date,
  add column if not exists effective_until date;

comment on column public.goal_asset_allocations.effective_from is 'Allocation starts on this date (null = from now / open start)';
comment on column public.goal_asset_allocations.effective_until is 'Allocation ends on this date (null = no end date)';

create index if not exists idx_goal_alloc_dates on public.goal_asset_allocations(asset_id, effective_from, effective_until);
