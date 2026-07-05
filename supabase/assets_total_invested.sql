-- Run in Supabase SQL Editor
-- Broker-reported total investment (MF SIP totals, stock cost basis, etc.)

alter table public.assets add column if not exists total_invested numeric;

comment on column public.assets.total_invested is 'Total amount invested per broker app (may differ from units×avg price due to rounding)';
