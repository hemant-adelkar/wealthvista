-- Run in Supabase SQL Editor
-- Recurring goals: target_amount is per month / quarter / year

alter table public.goals
  add column if not exists recurrence text not null default 'none'
    check (recurrence in ('none', 'monthly', 'quarterly', 'yearly'));

alter table public.goals
  add column if not exists recurrence_start date;

comment on column public.goals.recurrence is 'none = one-time lump target; monthly|quarterly|yearly = target_amount repeats each period';
comment on column public.goals.recurrence_start is 'Optional anchor date for period tracking (defaults to created_at)';
