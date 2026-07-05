-- Run in Supabase SQL Editor (after assets_property_loan.sql)
-- Upfront costs at purchase: stamp duty, registration, broker, documentation, etc.

alter table public.assets add column if not exists acquisition_costs_total numeric default 0;

comment on column public.assets.acquisition_costs_total is 'One-time purchase costs: stamp duty, registration, broker, documentation (excludes down payment)';
