# MF Central Import — Setup

WealthVista imports mutual fund holdings via **MF Central** (CAMS/KFintech consolidated view).

## Modes

| Mode | Env | Behaviour |
|------|-----|-----------|
| **mock** (default) | unset or `MF_CENTRAL_MODE=mock` | Sample holdings; any 6-digit OTP works |
| **live** | `MF_CENTRAL_MODE=live` + API credentials | Real MF Central / Setu API |

## Mock mode (now)

No extra config. On Assets → **Import holdings**:

1. Profile must have **PAN** and **mobile**
2. Enter any **6-digit OTP** (e.g. `123456`)
3. Review 3 sample holdings → import
4. Assets saved with `source: mf_central`, `external_id`, `last_synced_at`

## Live mode (production)

Add to `.env.local` (server-only keys — never expose to client):

```env
MF_CENTRAL_MODE=live
MF_CENTRAL_API_URL=https://your-provider.example.com/v1
MF_CENTRAL_API_KEY=your_secret_key
```

### Integration options (C1 decision)

| Path | Pros | Cons |
|------|------|------|
| **Setu / Finvu** | Faster onboarding, MF Central bundled | Fees, revenue share |
| **Direct MF Central** | Full control | Registration, compliance, longer setup |

Live API route: `POST /api/import/mf-central/sync`  
Expected provider response shape:

```json
{
  "holdings": [
    {
      "folio": "12345678/91",
      "schemeName": "Fund Name - Direct Plan - Growth",
      "isin": "INFxxxx",
      "amfiCode": 120197,
      "units": 100.5,
      "nav": 45.2,
      "value": 4542,
      "monthlySip": 5000,
      "registrar": "CAMS"
    }
  ]
}
```

## Architecture

```
MfCentralImportWizard (UI)
  → POST /api/import/mf-central/sync (OTP → holdings)
  → lib/import/mfCentralMapper (ISIN/name → scheme_code via mfapi.in)
  → applyMfCentralImport (upsert by external_id)
  → assets table
```

## Reconciliation

- `external_id` = `mf_central:{folio}:{isin|amfiCode|schemeName}`
- Re-import updates existing rows with same `external_id`
- Manual assets unchanged (`source: manual`)

## Files

| File | Purpose |
|------|---------|
| `components/MfCentralImportWizard.tsx` | Import UI |
| `app/api/import/mf-central/sync/route.ts` | Sync API |
| `lib/import/mfCentralMapper.ts` | Map + scheme resolution |
| `lib/import/applyMfCentralImport.ts` | Upsert to Supabase |
| `lib/import/mfCentralMock.ts` | Dev mock data |
