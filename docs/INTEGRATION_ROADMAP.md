# WealthVista — Integration & Auth Roadmap

> Manual entry is the foundation. Auto-import layers on top. Manual is never removed.

**Live progress:** [TRACK_STATUS.md](./TRACK_STATUS.md) — update task status there after each session.

## Track status (snapshot)

| Track | Description | Status |
|-------|-------------|--------|
| **A** | Import prep (DB + assets UI) | ✅ Done |
| **B** | Google + Mobile OTP + profile | ✅ Done (Google); Phone optional |
| **C** | MF Central import | ✅ Done (mock); live API pending |
| **D** | Account Aggregator | ⬜ **Next** |
| **D** | Account Aggregator | ⬜ Not started |
| **E** | EPF & brokers | ⬜ Not started |

## Auth policy

- **Primary:** Google (Gmail) OAuth **OR** Mobile OTP (+91)
- **Deprecated:** Email/password (removed from login UI)
- One user = one Supabase auth identity; profile stores mobile, PAN, name

## Current state (baseline)

| Layer | Status |
|-------|--------|
| Auth | Google + Mobile OTP |
| Manual assets | 14 types, MF + SIP, edit flow |
| MF market data | `scheme_code` + mfapi.in |
| Projections | Market CAGR from NAV history |
| Auto-import | Placeholder UI (Phase 2) |

## Target architecture

```
User → [Manual entry | Import wizard]
Import → Identity (Google / Mobile OTP + PAN + consent)
       → MF Central | Account Aggregator | EPFO
       → assets table (same schema)
       → Dashboard | Projections | Goals
```

## Phases

### Phase 0 — Manual foundation + import prep (Track A) ✅ Done
See [TRACK_STATUS.md](./TRACK_STATUS.md#track-a--manual-foundation--import-prep--done)

### Phase 1 — Identity (Track B) 🔄 In progress
Code done; pending Supabase Google + Phone provider setup. See [TRACK_STATUS.md](./TRACK_STATUS.md#track-b--identity-google--mobile-otp--in-progress)

### Phase 2 — MF Central import (Track C) ⬜ Next
See [TRACK_STATUS.md](./TRACK_STATUS.md#track-c--mf-central-import--not-started)

### Phase 3 — Account Aggregator (6–12 weeks)
- Partner: Setu / Finvu / OneMoney
- Banks, FDs, some broker/MF via FIP
- Consent expiry + re-consent UX

### Phase 4 — EPF, brokers, manual forever assets
- EPF: UAN + OTP
- Stocks: broker or AA demat
- PPF, postal, real estate, gold: manual only

## Database migrations

All three applied in Supabase (2026-05-31). For new environments, run in order:

1. `supabase/assets_mf_scheme.sql` ✅
2. `supabase/assets_import_metadata.sql` ✅
3. `supabase/user_profiles.sql` ✅

## Asset source values

- `manual` — user entered (default)
- `mf_central` — MF Central sync
- `account_aggregator` — AA import
- `epfo` — EPF passbook

## Supabase setup (Dashboard)

### Google OAuth
1. Authentication → Providers → Google → Enable
2. Google Cloud Console: OAuth client ID, redirect URI `{SUPABASE_URL}/auth/v1/callback`
3. Site URL / Redirect URLs: `http://localhost:3000/auth/callback` (dev) and production URL

### Mobile OTP
1. Authentication → Providers → Phone → Enable
2. Configure SMS (Twilio / MessageBird / Vonage) or test OTP for dev
3. India numbers: `+91XXXXXXXXXX`

## Security notes

- Store PAN in DB; never log plain PAN
- Hash or encrypt PAN at rest when verification API is added (Phase 2)
- Import API keys server-side only (`app/api/import/*`)

## Recommended timeline

| When | Milestone | Track |
|------|-----------|-------|
| Done | Import prep + code for auth/profile | A ✅, B (code) |
| Now | Supabase Google + Phone config + E2E test | B |
| Next | MF Central import scaffolding | C |
| +2 months | MF Central live | C |
| +4 months | Account Aggregator | D |
| Ongoing | EPF, brokers; manual for rest | E |
