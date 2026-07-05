# Deploy WealthVista (Production)

WealthVista is a **Next.js 16** app with **Supabase** auth + database.  
Recommended host: **[Vercel](https://vercel.com)** (free tier works for personal use).

Production build verified locally: `npm run build` ✅

---

## 1. Push code to GitHub

From `wealthvista-app/`:

```bash
git init
git add .
git commit -m "Initial WealthVista app"
```

Create a repo on GitHub (e.g. `wealthvista`), then:

```bash
git remote add origin git@github.com:YOUR_USERNAME/wealthvista.git
git branch -M main
git push -u origin main
```

> `.env.local` is gitignored — never commit secrets.

---

## 2. Deploy on Vercel

1. Go to [vercel.com/new](https://vercel.com/new)
2. **Import** your GitHub repo
3. **Root Directory:** leave as repo root if the repo *is* `wealthvista-app`,  
   OR set **Root Directory → `wealthvista-app`** if the repo contains the parent folder
4. Framework: **Next.js** (auto-detected)
5. **Environment variables** (Production + Preview):

   | Name | Value |
   |------|--------|
   | `NEXT_PUBLIC_SUPABASE_URL` | `https://bzxnlctnvxyhylpvvgwo.supabase.co` |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | from Supabase → Settings → API → `anon` `public` |

6. Click **Deploy**

Your live URL will look like: `https://wealthvista-xxxx.vercel.app`

---

## 3. Supabase — auth URLs (required for Google login)

Dashboard: [Auth URL Configuration](https://supabase.com/dashboard/project/bzxnlctnvxyhylpvvgwo/auth/url-configuration)

Replace `YOUR_VERCEL_URL` with your real Vercel URL (no trailing slash):

| Setting | Value |
|---------|--------|
| **Site URL** | `https://YOUR_VERCEL_URL` |
| **Redirect URLs** | `https://YOUR_VERCEL_URL/auth/callback` |
| | `https://YOUR_VERCEL_URL/**` (optional wildcard) |

Keep `http://localhost:3000/auth/callback` if you still develop locally.

---

## 4. Google OAuth — production URLs

In [Google Cloud Console](https://console.cloud.google.com/) → **Credentials** → your OAuth client:

**Authorized JavaScript origins** — add:
- `https://YOUR_VERCEL_URL`

**Authorized redirect URIs** — keep (do not change):
- `https://bzxnlctnvxyhylpvvgwo.supabase.co/auth/v1/callback`

Supabase handles the OAuth callback; your app only needs `/auth/callback` in Supabase redirect URLs (step 3).

---

## 5. Database migrations (Supabase SQL Editor)

Run these in order if not already applied on your production Supabase project:

```
supabase/user_profiles.sql
supabase/assets_mf_scheme.sql
supabase/assets_mf_nav.sql
supabase/assets_stock_symbol.sql
supabase/assets_total_invested.sql
supabase/assets_mf_mode.sql
supabase/assets_property_loan.sql
supabase/assets_property_costs.sql
supabase/assets_property_acquisition.sql
supabase/assets_lic_premium.sql
supabase/assets_lic_policy_terms.sql
supabase/assets_import_metadata.sql
supabase/asset_history.sql
supabase/goal_asset_allocations.sql
supabase/goal_asset_allocations_dates.sql
supabase/goals_recurrence.sql
```

Open each file, paste into **SQL Editor → Run**.

---

## 6. Verify production

1. Open `https://YOUR_VERCEL_URL`
2. **Continue with Google** → should redirect to `/auth/callback` → `/profile` or `/dashboard`
3. Add an asset (LIC, MF, etc.) and confirm save works
4. Check Vercel **Deployments → Logs** if anything fails

---

## 7. Custom domain (optional)

1. Vercel → Project → **Settings → Domains** → add e.g. `wealthvista.in`
2. Add DNS records at your registrar (Vercel shows exact values)
3. Update **Supabase Site URL** + **Redirect URLs** to the custom domain
4. Add custom domain to Google **Authorized JavaScript origins**

---

## Optional env vars

| Variable | When needed |
|----------|-------------|
| `MF_CENTRAL_MODE=mock` | Default — MF Central import uses mock data |
| `MF_CENTRAL_MODE=live` | Real MF Central API (requires `MF_CENTRAL_API_URL`, `MF_CENTRAL_API_KEY`) |

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| Blank page / Supabase errors | Check env vars on Vercel; redeploy after adding them |
| Google login fails | Supabase redirect URLs + Google origins (steps 3–4) |
| `redirect_uri_mismatch` | Google redirect must be Supabase URL, not Vercel |
| Save asset fails (column missing) | Run SQL migrations (step 5) |
| Works locally, not on Vercel | Vercel env vars must match `.env.local` keys |

---

## Redeploy after changes

Push to `main` → Vercel auto-redeploys.

Manual redeploy: Vercel dashboard → **Deployments → Redeploy**.
