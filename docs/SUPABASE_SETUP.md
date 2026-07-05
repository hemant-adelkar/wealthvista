# Supabase Auth Setup — WealthVista

Project URL: `https://bzxnlctnvxyhylpvvgwo.supabase.co`

---

## Error: `Unsupported provider: provider is not enabled`

This means **Google is not turned on** in Supabase. Fix below (Section 1).

---

## 1. Enable Google OAuth

### Step A — Google Cloud Console

1. Open [Google Cloud Console](https://console.cloud.google.com/)
2. Create or select a project
3. **APIs & Services → OAuth consent screen**
   - User type: **External** (for testing) or Internal (Workspace only)
   - Add app name, support email, developer email
   - Add scopes: `email`, `profile`, `openid`
   - Add test users (your Gmail) if app is in **Testing** mode
4. **APIs & Services → Credentials → Create Credentials → OAuth client ID**
   - Application type: **Web application**
   - **Authorized JavaScript origins:**
     - `http://localhost:3000`
     - `https://bzxnlctnvxyhylpvvgwo.supabase.co`
   - **Authorized redirect URIs:**
     - `https://bzxnlctnvxyhylpvvgwo.supabase.co/auth/v1/callback`
5. Copy **Client ID** and **Client Secret**

### Step B — Supabase Dashboard

**Direct link (your project):**  
https://supabase.com/dashboard/project/bzxnlctnvxyhylpvvgwo/auth/providers

#### How to find it in the UI

Supabase has renamed this area in newer dashboards. Try these paths:

| UI version | Where Google lives |
|------------|-------------------|
| **Classic** | Left sidebar → **Authentication** → **Providers** → scroll to **Google** |
| **New (2025+)** | Left sidebar → **Authentication** → **Sign In / Providers** → **Third-party** tab → **Google** |
| **Alternative** | **Authentication** → **Configuration** → **Auth Providers** |

If you only see **Users**, **Policies**, or **Hooks** under Authentication, click **Authentication** again to expand sub-items, or use the **direct link** above.

#### Enable Google

1. Open the providers page (link above)
2. Find **Google** in the list (use page search: `Ctrl+F` → `Google`)
3. Click **Google** to expand
4. Toggle **Enable Sign in with Google** → **ON**
5. Paste **Client ID** and **Client Secret** from Google Cloud
6. Click **Save**

#### Still don’t see Google?

- Confirm you opened the **project** (WealthVista), not the org home page
- Project ref must match `.env.local`: `bzxnlctnvxyhylpvvgwo`
- Try a different browser or incognito (cached old UI)
- You need **Owner** or **Admin** role on the project to edit providers


### Step C — Redirect URLs (Supabase)

**Direct link:**  
https://supabase.com/dashboard/project/bzxnlctnvxyhylpvvgwo/auth/url-configuration

1. **Site URL:** `http://localhost:3000` (dev)
3. **Redirect URLs** — add:
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/**` (optional wildcard for dev)
4. Save

### Step D — Test

1. Restart dev server: `npm run dev`
2. Open `http://localhost:3000`
3. Click **Continue with Google**
4. After Google login → should land on `/auth/callback` → `/profile` or `/dashboard`

---

## 2. Enable Mobile OTP (optional, for Track B)

1. **Authentication → Providers → Phone** → Enable
2. Configure SMS provider:
   - **Twilio** (recommended for production), or
   - Supabase test numbers for local dev
3. India format in app: `+91` + 10 digits

---

## 3. Checklist

| Step | Done |
|------|------|
| Google OAuth client created in Google Cloud | ✅ |
| Redirect URI `…supabase.co/auth/v1/callback` added | ✅ |
| Google provider enabled in Supabase | ✅ |
| Client ID + Secret saved in Supabase | ✅ |
| `http://localhost:3000/auth/callback` in Redirect URLs | ✅ |
| Google login tested end-to-end | ✅ |
| Phone provider enabled (if using OTP) | ⬜ |

---

## Common follow-up errors

| Error | Fix |
|-------|-----|
| `provider is not enabled` | Enable Google in Supabase Providers (Section 1B) |
| `redirect_uri_mismatch` | Add exact URI in Google Cloud redirect URIs |
| `Access blocked: app not verified` | Add your Gmail as test user in OAuth consent screen |
| Callback loops / no session | Ensure `/auth/callback` is in Supabase Redirect URLs |
| `invalid request: both auth code and code verifier should be non-empty` | Clear cookies; retry; ensure callback uses `exchangeCodeForSession` |

---

## Production

When deploying (e.g. Vercel):

1. Add production URL to Google **Authorized origins** and Supabase **Redirect URLs**
   - e.g. `https://your-app.vercel.app/auth/callback`
2. Update Supabase **Site URL** to production URL
