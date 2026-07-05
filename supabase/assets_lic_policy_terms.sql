-- Run in Supabase SQL Editor
-- LIC policy terms: sum assured, policy term, premium paying term

alter table public.assets add column if not exists sum_assured numeric default 0;
alter table public.assets add column if not exists policy_term_years integer;
alter table public.assets add column if not exists premium_payment_term_years integer;

comment on column public.assets.sum_assured is 'LIC base sum assured (₹)';
comment on column public.assets.policy_term_years is 'Total policy duration in years';
comment on column public.assets.premium_payment_term_years is 'Years premiums are paid (PPT); may be shorter than policy term';
