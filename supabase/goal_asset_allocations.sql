-- Run in Supabase SQL Editor
-- Links goals to assets with optional split (e.g. 60% of an MF toward Retirement)

create table if not exists public.goal_asset_allocations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null references public.goals(id) on delete cascade,
  asset_id uuid not null references public.assets(id) on delete cascade,
  allocation_pct numeric(5, 2) not null default 100
    check (allocation_pct > 0 and allocation_pct <= 100),
  created_at timestamptz default now(),
  unique (goal_id, asset_id)
);

create index if not exists idx_goal_alloc_goal on public.goal_asset_allocations(goal_id);
create index if not exists idx_goal_alloc_asset on public.goal_asset_allocations(asset_id);
create index if not exists idx_goal_alloc_user on public.goal_asset_allocations(user_id);

alter table public.goal_asset_allocations enable row level security;

drop policy if exists "Users manage own goal allocations" on public.goal_asset_allocations;
create policy "Users manage own goal allocations" on public.goal_asset_allocations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

comment on table public.goal_asset_allocations is 'Many-to-many: asset value × allocation_pct counts toward goal progress';
