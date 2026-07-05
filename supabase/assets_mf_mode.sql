-- Run in Supabase SQL Editor
-- Persists user's MF investment mode selection (lump_sum | sip | both)

alter table public.assets add column if not exists mf_mode text;

comment on column public.assets.mf_mode is 'Mutual fund investment mode: lump_sum, sip, or both';
