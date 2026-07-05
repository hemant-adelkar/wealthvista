# WealthVista

Personal wealth tracker for Indian investors — track **assets**, **liabilities**, **goals**, and **projections** in one place. Supports bank accounts, FD, mutual funds (NAV-linked), stocks, gold, property, LIC, ESOP, EPF/NPS, and more.

**Repository:** [github.com/hemant-adelkar/wealthvista](https://github.com/hemant-adelkar/wealthvista)

---

## What you need before starting

| Tool | Purpose |
|------|---------|
| [Node.js 20+](https://nodejs.org) | Run the app |
| [Supabase](https://supabase.com) account (free) | Database + Google login |
| [Google Cloud](https://console.cloud.google.com) account (free) | OAuth for “Continue with Google” |
| [Vercel](https://vercel.com) account (free, optional) | Deploy to production |

---

## 1. Clone and install

```bash
git clone https://github.com/hemant-adelkar/wealthvista.git
cd wealthvista
npm install
```

---

## 2. Create a Supabase project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**
2. Choose a name (e.g. `wealthvista`), set a **database password**, pick a region close to you
3. Wait until the project is ready (~2 minutes)
4. Open **Project Settings → API** and copy:
   - **Project URL** → `https://YOUR_PROJECT_REF.supabase.co`
   - **anon public** key (under Project API keys)

---

## 3. Environment variables (local)

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_public_key_here
```

> **Never commit `.env.local`.** It is already in `.gitignore`.

---

## 4. Run database schema

In Supabase: **SQL Editor → New query**. Open `supabase/schema.sql`, paste the entire file, click **Run**.

Safe to re-run on an existing project — it only creates missing tables, columns, indexes, and policies.

---

## 5. Enable Google sign-in

### A — Google Cloud Console

1. [Google Cloud Console](https://console.cloud.google.com/) → create or select a project
2. **APIs & Services → OAuth consent screen** → configure (External is fine for personal use)
3. **APIs & Services → Credentials → Create Credentials → OAuth client ID**
   - Type: **Web application**
   - **Authorized JavaScript origins:**
     - `http://localhost:3000`
     - `https://YOUR_PROJECT_REF.supabase.co`
   - **Authorized redirect URIs:**
     - `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`
4. Copy **Client ID** and **Client Secret**

### B — Supabase Dashboard

1. **Authentication → Providers → Google** → Enable
2. Paste Client ID and Client Secret → **Save**
3. **Authentication → URL Configuration**
   - **Site URL:** `http://localhost:3000`
   - **Redirect URLs:** add `http://localhost:3000/auth/callback`

More detail: [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md)

---

## 6. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) → **Continue with Google** → complete profile → use **Assets**, **Goals**, **Projections**.

Verify production build (optional):

```bash
npm run build
npm start
```

---

## 7. Deploy to production (Vercel)

### Push to GitHub (if not already)

```bash
git branch -M main
git push -u origin main
```

Use a [Personal Access Token](https://github.com/settings/tokens) or SSH if HTTPS login fails.

### Import on Vercel

1. [vercel.com/new](https://vercel.com/new) → Import **hemant-adelkar/wealthvista**
2. Framework: **Next.js** (auto-detected)
3. **Environment variables** (Production + Preview):

   | Name | Value |
   |------|--------|
   | `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon public key |

4. **Deploy** → note your URL (e.g. `https://wealthvista-xxx.vercel.app`)

### Update auth for production

**Supabase → Authentication → URL Configuration**

| Setting | Value |
|---------|--------|
| Site URL | `https://YOUR_VERCEL_URL` |
| Redirect URLs | `https://YOUR_VERCEL_URL/auth/callback` |

Keep `http://localhost:3000/auth/callback` for local dev.

**Google Cloud → OAuth client → Authorized JavaScript origins** — add:

```
https://YOUR_VERCEL_URL
```

Do **not** change the Supabase callback URI in Google (`https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`).

Full checklist: [docs/DEPLOY.md](docs/DEPLOY.md)

---

## Project structure

```
app/                  # Pages (assets, goals, dashboard, projections, profile)
app/api/              # MF/stocks/gold market data, MF Central import
components/           # Forms (LIC, property, MF, stocks, ESOP, gold)
lib/                  # Business logic (P&L, LIC, property, projections)
supabase/             # schema.sql — run once in Supabase SQL Editor
docs/                 # Setup guides and roadmap
public/               # Static assets
.env.example          # Template for environment variables (safe to commit)
.env.local            # Your secrets — never commit
```

---

## Features

- **Assets:** Bank, FD, MF (scheme code + live NAV), Stocks/ETF, Gold, Property, LIC, ESOP, EPF/NPS
- **Liabilities:** Home loan, personal loan, etc.
- **Goals:** Link assets to goals, track progress
- **Projections:** Future wealth scenarios
- **Auth:** Google OAuth via Supabase (no password stored in app)

---

## Optional: MF Central import

Default mode uses **mock data** for development. For live MF Central API:

```env
MF_CENTRAL_MODE=live
MF_CENTRAL_API_URL=
MF_CENTRAL_API_KEY=
```

See [docs/MF_CENTRAL_SETUP.md](docs/MF_CENTRAL_SETUP.md).

---

## Security

| Rule | Why |
|------|-----|
| Never commit `.env.local` | Contains API keys |
| Never commit `SUPABASE_SERVICE_ROLE_KEY` | Bypasses all row-level security |
| Only `NEXT_PUBLIC_*` vars go in frontend | They are visible in the browser — anon key is designed for this |
| Rotate keys if accidentally pushed | Supabase → Settings → API → regenerate |

The public repo contains **no passwords or secret keys** — only empty placeholders in `.env.example`.

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `provider is not enabled` | Enable Google in Supabase → Authentication → Providers |
| `redirect_uri_mismatch` | Match Google redirect URI exactly to `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback` |
| Google login works locally, not on Vercel | Add Vercel URL to Supabase redirect URLs + Google JS origins |
| Save asset fails (column missing) | Run `supabase/schema.sql` in Supabase SQL Editor |
| `git push` 403 | Use GitHub PAT or SSH; username must be `hemant-adelkar` |
| Blank page after deploy | Set env vars on Vercel and redeploy |

---

## Documentation index

| File | Contents |
|------|----------|
| [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) | Google OAuth step-by-step |
| [docs/DEPLOY.md](docs/DEPLOY.md) | Production deploy checklist |
| [docs/MF_CENTRAL_SETUP.md](docs/MF_CENTRAL_SETUP.md) | MF Central import |
| [docs/INTEGRATION_ROADMAP.md](docs/INTEGRATION_ROADMAP.md) | Planned integrations |
| [docs/TRACK_STATUS.md](docs/TRACK_STATUS.md) | Feature completion status |

---

## Tech stack

- **Next.js 16** (App Router) + **React 19** + **TypeScript**
- **Supabase** (Postgres + Auth)
- **Vercel** (hosting)
- Market data: AMFI (MF), public quote APIs (stocks/gold)

---

## License

Private / personal use. Update this section if you open-source under a specific license.
