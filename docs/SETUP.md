# Setup guide

About 30 to 45 minutes, all free. You need three accounts: **Supabase** (database and sign-in), **Google Cloud** (only for "Continue with Google"), and **Vercel** (hosting). You also need GitHub and Node.js 20+ on your computer. VS Code is optional; you only need it if you want to edit the code.

Keep two values handy as you go: your Supabase **Project URL** and **anon (publishable) key**. Both are safe to put in the frontend. Never put the **service_role / secret key** anywhere in this project.

---

## 1. Create the Supabase project

1. Go to supabase.com → **New project**. Name it `macro-tracker`, set a database password (save it in your password manager), region **East US**, plan **Free**.
2. When it's ready, open **Project Settings → API** (newer dashboards: **Project Settings → API Keys**) and copy:
   - **Project URL**, like `https://abcdxyz.supabase.co`. The part before `.supabase.co` is your **project ref**.
   - **anon public** key (newer dashboards call it the **publishable** key, starting `sb_publishable_`). Either works.

## 2. Create the database

1. In Supabase open **SQL Editor → New query**.
2. Paste the whole file `supabase/migrations/20261223000001_schema.sql` and click **Run**. You should see "Success. No rows returned".
3. New query again, paste `supabase/migrations/20261223000002_seed_foods.sql`, **Run**. This loads 546 starter foods.
4. Check **Table Editor**: you should see `foods`, `log_entries`, `day_logs`, `goal_profiles` and the rest, each with a green "RLS enabled" badge.

## 3. Turn on sign-in

**Redirect URLs** (Authentication → URL Configuration):
- **Site URL**: `http://localhost:5173` for now. You'll change it to your Vercel URL in step 7.
- **Redirect URLs**: add `http://localhost:5173/**`.

**Magic link** is on by default (Authentication → Sign In / Providers → Email). Supabase's built-in email is rate-limited on the free tier (a few emails per hour), so Google is the smoother daily sign-in. You stay signed in on each device anyway.

**Google**:
1. Go to console.cloud.google.com → create a project called `macro-tracker`.
2. **APIs & Services → OAuth consent screen** (may be labelled **Google Auth Platform**): choose **External**, app name `Macros`, your email for support and developer contact. Under **Audience / Test users**, add your own Gmail. (Leaving it in Testing is fine for a personal app.)
3. **Credentials → Create credentials → OAuth client ID** → **Web application**.
   - **Authorized JavaScript origins**: `http://localhost:5173` (add your Vercel URL later).
   - **Authorized redirect URIs**: `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`
4. Copy the **Client ID** and **Client secret**.
5. In Supabase: **Authentication → Sign In / Providers → Google** → enable, paste both, **Save**. The client secret lives only in Supabase, never in the app.

## 4. Food search function (USDA, optional but recommended)

This lets you search USDA FoodData Central for anything not in your list. The USDA key stays on Supabase's server.

1. Get a free key at https://fdc.nal.usda.gov/api-key-signup (it's emailed to you instantly).
2. In a terminal, in the project folder:
   ```bash
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT-REF
   npx supabase secrets set FDC_API_KEY=your-usda-key
   npx supabase functions deploy food-search
   ```
   Without a key it falls back to USDA's shared `DEMO_KEY`, which hits rate limits fast.
3. Optional hardening after you deploy (step 7): `npx supabase secrets set ALLOWED_ORIGINS=https://your-app.vercel.app,http://localhost:5173`

## 5. Run it locally

```bash
npm install
cp .env.example .env.local
# edit .env.local: paste your Project URL and anon/publishable key
npm run dev
```
Open http://localhost:5173, sign in, and log something. Set your lifting and rest day goals in **Settings** first.

## 6. Push to GitHub

Create an empty **private** repo on GitHub named `macro-tracker` (no README), then:
```bash
git init
git add -A
git commit -m "Macro tracker"
git branch -M main
git remote add origin https://github.com/justinhnat/macro-tracker.git
git push -u origin main
```
`.env.local` is in `.gitignore`, so your keys don't get pushed.

## 7. Deploy on Vercel

1. vercel.com → sign in with GitHub → **Add New → Project** → import `macro-tracker`. Vercel detects Vite.
2. **Environment Variables**: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` with the same values as `.env.local`.
3. **Deploy**. You'll get a URL like `https://macro-tracker-xyz.vercel.app`.
4. Back in Supabase → Authentication → URL Configuration: set **Site URL** to that URL and add `https://macro-tracker-xyz.vercel.app/**` to **Redirect URLs**.
5. In Google Cloud → your OAuth client: add the Vercel URL to **Authorized JavaScript origins**.

Every `git push` to `main` redeploys automatically.

## 8. Put it on your phone

- **iPhone**: open your Vercel URL in **Safari** → Share → **Add to Home Screen**. Sign in once inside the installed app (magic links can open in Safari instead, so Google sign-in is easier here).
- **Android**: open it in Chrome → ⋮ → **Install app**.

---

## Staying on the free tier

- Supabase Free: 500 MB database (years of food logs fit in a few MB), 50,000 monthly active users, 500,000 Edge Function calls a month. Free projects **pause after 7 days with no activity**; using the app daily keeps it awake, and a paused project can be restored from the dashboard.
- Vercel Hobby: free for personal projects.
- Nothing here needs a credit card.

## Security notes

- The browser only has the anon/publishable key. Every table has row-level security, so a signed-in user can only read and write rows with their own `user_id`. The anonymous role has no table access at all.
- The 546 starter foods are shared and read-only. Editing one saves your own copy.
- The USDA key and Google client secret live only in Supabase.

## Troubleshooting

- **"Almost there" screen**: the two `VITE_` env vars are missing. On Vercel, add them and redeploy.
- **Google sign-in sends you to localhost**: update Site URL and Redirect URLs in Supabase (step 7.4).
- **"Search failed" in Search USDA**: the `food-search` function isn't deployed, or the USDA key is missing.
- **Magic link email doesn't arrive**: check spam, wait a few minutes (rate limit), or use Google.
