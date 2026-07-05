-- Run in Supabase SQL Editor (after assets_property_costs.sql)
-- Home loan: original amount + outstanding for principal vs interest split

alter table public.assets add column if not exists loan_amount numeric default 0;
alter table public.assets add column if not exists loan_outstanding numeric default 0;

comment on column public.assets.loan_amount is 'Original home loan sanctioned amount';
comment on column public.assets.loan_outstanding is 'Remaining loan principal today (for EMI split)';
