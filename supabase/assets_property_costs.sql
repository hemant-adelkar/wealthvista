-- Run in Supabase SQL Editor
-- Home / property: purchase date, running costs & rental income

alter table public.assets add column if not exists purchase_date date;
alter table public.assets add column if not exists emi_paid_total numeric default 0;
alter table public.assets add column if not exists maintenance_paid_total numeric default 0;
alter table public.assets add column if not exists rent_received_total numeric default 0;

comment on column public.assets.purchase_date is 'Property purchase date (for annualized return)';
comment on column public.assets.emi_paid_total is 'Cumulative home loan EMI paid till now';
comment on column public.assets.maintenance_paid_total is 'Cumulative maintenance/society charges paid till now';
comment on column public.assets.rent_received_total is 'Cumulative rent received till now';
