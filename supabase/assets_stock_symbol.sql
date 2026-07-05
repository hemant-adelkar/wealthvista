-- Run in Supabase SQL Editor
-- Links stock/ETF assets to market symbol (e.g. RELIANCE.NS)

alter table public.assets add column if not exists stock_symbol text;

create index if not exists idx_assets_stock_symbol on public.assets(stock_symbol);

comment on column public.assets.stock_symbol is 'Yahoo Finance symbol e.g. RELIANCE.NS, INFY.NS';
