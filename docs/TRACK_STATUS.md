# WealthVista — Track Progress

> **Last updated:** 2026-06-07  
> **Next up:** Track C live API (Setu/MF Central credentials) or **Track D** (Account Aggregator)

Use this file to resume work. Full plan: [INTEGRATION_ROADMAP.md](./INTEGRATION_ROADMAP.md)

---

## Summary

| Track | Phase | Status | Blocker |
|-------|-------|--------|---------|
| **A** | Phase 0 — Import prep | **Done** | — |
| **B** | Phase 1 — Auth + profile | **Done** (Google) | Phone OTP optional (B10, B13) |
| **C** | Phase 2 — MF Central | **Done** (mock) | Live API needs partner credentials |
| **D** | Phase 3 — Account Aggregator | **Not started** | AA partner (Setu / Finvu / OneMoney) |
| **E** | Phase 4 — EPF & brokers | **Not started** | Phase 2–3 complete |

---

## Track A — Manual foundation + import prep ✅ DONE

**Goal:** Data model and UI ready for future auto-import without blocking manual use.

| # | Task | Status | Notes |
|---|------|--------|-------|
| A1 | Run `assets_mf_scheme.sql` | ✅ Done | User confirmed SQL executed |
| A2 | Run `assets_import_metadata.sql` | ✅ Done | `source`, `external_id`, `last_synced_at` |
| A3 | Run `user_profiles.sql` | ✅ Done | RLS enabled |
| A4 | Assets UI: Add manually + Import holdings | ✅ Done | `app/assets/page.tsx` |
| A5 | Import placeholder modal | ✅ Done | `components/ImportHoldingsPlaceholder.tsx` |
| A6 | Source badge on asset rows | ✅ Done | `lib/assetSource.ts` |
| A7 | New assets save with `source: manual` | ✅ Done | Insert only; edits preserve source |
| A8 | MF scheme search + auto NAV | ✅ Done | Pre-Track A |
| A9 | Market-based projections | ✅ Done | Pre-Track A |

**Deliverables:** All code shipped. DB migrations applied.

---

## Track B — Identity (Google + Mobile OTP) ✅ DONE (Google)

**Goal:** Gmail or mobile OTP login; profile with name, mobile, PAN.

| # | Task | Status | Notes |
|---|------|--------|-------|
| B1 | Remove email/password login | ✅ Done | `app/page.tsx` |
| B2 | Google OAuth sign-in | ✅ Done | |
| B3 | Mobile OTP sign-in (+91) | ✅ Done | Code ready |
| B4 | OAuth callback route | ✅ Done | `app/auth/callback/page.tsx` |
| B5 | Profile page | ✅ Done | `/profile` |
| B6 | Profile redirect if name missing | ✅ Done | Dashboard checks `user_profiles` |
| B7 | PAN format validation | ✅ Done | `lib/pan.ts` |
| B8 | Shared nav with Profile link | ✅ Done | `components/AppNav.tsx` |
| B9 | Enable Google in Supabase Dashboard | ✅ Done | Sign In / Providers → Google |
| B10 | Enable Phone + SMS in Supabase | ⬜ Optional | Only if using mobile OTP |
| B11 | Add redirect URL `…/auth/callback` | ✅ Done | URL Configuration |
| B12 | End-to-end test Google login | ✅ Done | User confirmed working |
| B13 | End-to-end test mobile OTP login | ⬜ Optional | After B10 |

**When ready for imports:** Start **Track C**.

---

## Track C — MF Central import ✅ DONE (mock mode)

**Goal:** Import mutual fund holdings via PAN + MF Central OTP into `assets`.

| # | Task | Status | Notes |
|---|------|--------|-------|
| C1 | Choose integration path (direct MF Central vs Setu/Finvu) | ✅ Done | Documented in `docs/MF_CENTRAL_SETUP.md`; mock default |
| C2 | `app/api/import/mf-central/sync` route | ✅ Done | Mock + live stub |
| C3 | `lib/import/mfCentralMapper.ts` | ✅ Done | API response → asset payload |
| C4 | ISIN/name → `scheme_code` resolution | ✅ Done | Reuses `lib/mfMarketData.ts` |
| C5 | Import review UI | ✅ Done | `components/MfCentralImportWizard.tsx` |
| C6 | Reconciliation by `external_id` | ✅ Done | `lib/import/applyMfCentralImport.ts` |
| C7 | Set `source: mf_central`, `last_synced_at` | ✅ Done | On insert/update |
| C8 | Profile gate: PAN + mobile required | ✅ Done | Wizard redirects to `/profile` |
| C9 | Live MF Central / Setu API wiring | ⬜ Pending | Set `MF_CENTRAL_MODE=live` + credentials |

**Try it:** Assets → Import holdings → OTP `123456` (mock) → select → import.

**When live API ready:** Complete C9, then start Track D.

---

## Track D — Account Aggregator ⬜ NOT STARTED

**Goal:** Bank accounts, FDs, partial investments via AA consent.

| # | Task | Status | Notes |
|---|------|--------|-------|
| D1 | AA partner selection + contract | ⬜ Pending | Setu / Finvu / OneMoney |
| D2 | Consent journey embed | ⬜ Pending | |
| D3 | FI data → assets mapper | ⬜ Pending | Bank, FD types |
| D4 | `source: account_aggregator` + sync | ⬜ Pending | |
| D5 | Consent expiry + re-consent UX | ⬜ Pending | |

**Depends on:** Track C (optional) or Track B complete.

---

## Track E — EPF, brokers, manual-only assets ⬜ NOT STARTED

| # | Task | Status | Notes |
|---|------|--------|-------|
| E1 | EPFO UAN + OTP flow | ⬜ Pending | |
| E2 | Demat / broker via AA or broker API | ⬜ Pending | |
| E3 | Document manual-only types (PPF, property, gold) | ⬜ Pending | No API; manual forever |

---

## Database migration log

| File | Applied | Date |
|------|---------|------|
| `supabase/assets_mf_scheme.sql` | ✅ Yes | 2026-05-31 |
| `supabase/assets_import_metadata.sql` | ✅ Yes | 2026-05-31 |
| `supabase/user_profiles.sql` | ✅ Yes | 2026-05-31 |

---

## Key files (quick reference)

| Area | Path |
|------|------|
| Roadmap | `docs/INTEGRATION_ROADMAP.md` |
| This tracker | `docs/TRACK_STATUS.md` |
| Login | `app/page.tsx` |
| Auth helpers | `lib/auth.ts` |
| Profile | `app/profile/page.tsx`, `lib/profile.ts` |
| Assets + import UI | `app/assets/page.tsx` |
| Import wizard | `components/MfCentralImportWizard.tsx` |
| MF Central setup | `docs/MF_CENTRAL_SETUP.md` |
| Import API | `app/api/import/mf-central/sync/route.ts` |
| Asset source labels | `lib/assetSource.ts` |

---

## Resume checklist (for next session)

1. **Test Track C mock import:** Profile (PAN + mobile) → Assets → Import → OTP `123456`.
2. **For production MF import:** Complete C9 — partner API + `MF_CENTRAL_MODE=live`.
3. **Or start Track D:** Account Aggregator (banks / FDs).
