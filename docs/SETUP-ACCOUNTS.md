# Turning on accounts (Supabase)

Until these steps are done, GA Draw runs exactly as before: everything is
saved in the browser. After them, coaches sign in (Google or an emailed link),
and a staff's cards are saved to its account, shared by everyone on the staff,
and update live.

About 20 minutes. You need: a Supabase account, a Google Cloud account (for
"Continue with Google"), and access to the Vercel project.

## 1. Create the Supabase project

1. Go to [supabase.com](https://supabase.com), sign in, **New project**.
2. Name it (e.g. `ga-draw`), pick a strong database password (save it in your
   password manager), and the region closest to your coaches (e.g. East US).
3. Wait for it to finish setting up.

## 2. Create the tables

1. In the project, open **SQL Editor** → **New query**.
2. Paste the whole of [`supabase/migrations/0001_accounts.sql`](../supabase/migrations/0001_accounts.sql) and **Run**.
   It should finish with "Success. No rows returned".

This creates the staff, member, invite, card and settings tables, and the
row level security rules that decide who can see what: only members of a
staff can read or change its cards. (These rules are tested by
`supabase/tests/run.sh`.)

## 3. Sign-in settings

**Authentication → URL Configuration**

- **Site URL**: your production address, e.g. `https://playbook-xxxx.vercel.app`
- **Redirect URLs**, add:
  - `https://playbook-xxxx.vercel.app/**` (production)
  - `https://*-tylerelam21s-projects.vercel.app/**` (Vercel preview builds)
  - `http://localhost:5173/**` (local development)

**Authentication → Providers → Email**: leave it on. That's what sends the
sign-in link; there are no passwords.

> Supabase's built-in email sender is limited to a few emails an hour and is
> meant for testing. Before a whole staff signs in, set up a real sender under
> **Authentication → Emails → SMTP Settings** (e.g. Resend, Postmark or your
> school's email provider).

## 4. Continue with Google

1. In [Google Cloud Console](https://console.cloud.google.com/), create (or
   pick) a project.
2. **APIs & Services → OAuth consent screen**: External, app name "GA Draw",
   your support email. Add the `email` and `profile` scopes. Publish it when
   you're ready for coaches outside your test users.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**
   - Authorized JavaScript origins: your production address
   - Authorized redirect URIs: `https://<your-project-ref>.supabase.co/auth/v1/callback`
     (copy it from Supabase: **Authentication → Providers → Google**, it shows the callback URL)
4. Copy the **Client ID** and **Client secret** into Supabase:
   **Authentication → Providers → Google**, turn it on, paste both, **Save**.

## 5. Connect the app (Vercel)

In Supabase, **Project Settings → API**, copy:

- **Project URL**
- **anon / publishable key** (not the `service_role` key, which must never go in the app)

In Vercel, **Project → Settings → Environment Variables**, add for
Production, Preview and Development:

| Name | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | the Project URL |
| `VITE_SUPABASE_ANON_KEY` | the anon / publishable key |

These two are meant to be public: they're built into the page, and the
database's security rules decide what a signed-in coach can touch.

Then **Deployments → … → Redeploy** the latest production deployment so the
build picks them up.

## 6. Try it

1. Open the site, click your initials (top right) → **Sign in**.
2. Sign in with Google or an emailed link.
3. **Start the staff**. The cards in that browser move to the staff.
4. Invite a second coach's email on the Staff page. When they sign in with
   that email, they join and see the same cards. Edit a card on one computer
   and watch it change on the other.

## Local development

Copy `app/.env.example` to `app/.env.local` and fill in the same two values.
`npm run dev` then signs in against the same Supabase project.
