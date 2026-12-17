# SpendGuard Deployment Guide

This guide covers deploying SpendGuard end to end:

1. Supabase (database + auth + storage)
2. invoice-service on Render/Railway (NVIDIA-powered extraction microservice)
3. Next.js frontend on Vercel
4. Post-deploy smoke test checklist

> **Security:** Never print or commit real secret values (`nvapi-…` NVIDIA keys, Gemini keys, Supabase service_role keys, JWTs, passwords). All secrets are set in platform dashboards, never in code.

---

## 1. Supabase (Database, Auth, Storage)

### 1.1 Run the base schema

In the Supabase project **SQL Editor**, run `supabase-schema.sql` first. This creates:

- `companies`, `users`, `subscriptions`, `team_members`, `invitations`, `invoice_uploads`, `renewal_alerts`
- RLS policies on every table
- The `signup_create_company()` RPC function (security definer)
- Helper views `company_monthly_spend` and `upcoming_renewals`

### 1.2 Run migration files in order

After `supabase-schema.sql`, run the remaining migration files in this order:

1. `supabase/migration-align-to-code.sql` — aligns the live DB to the current codebase (renames/adds tables/columns to match `profiles`-based app code, recreates `signup_create_company`).
2. `supabase/fix-signup-create-company.sql` — fixes the signup company-creation RPC.
3. `supabase/fix-403-onboarding.sql` — fixes onboarding 403 errors.
4. `supabase/fix-403-complete.sql` — completes the 403 fix.
5. `supabase/add-profile-trigger.sql` — adds the auto-profile-on-signup trigger.
6. `supabase/fix-team-member-role-check.sql` — **required.** Widens `team_members.role` and `invitations.role` CHECK constraints to allow `owner`/`viewer` (in addition to `admin`/`member`), matching the docs and app code.
7. `supabase/secure-invoice-storage.sql` — creates the private `invoices` storage bucket and company-scoped storage RLS policies.
8. `supabase/grant-table-permissions.sql` — grants INSERT/SELECT/UPDATE/DELETE on `public.subscriptions`, `team_members`, `invitations`, `profiles` to the `authenticated` role (needed in production).

### 1.3 Supabase Auth settings

In the Supabase dashboard (**Authentication → Settings**):

- **Site URL:** set to your production Vercel URL (e.g. `https://your-app.vercel.app`)
- **Auth redirect URLs (Additional Redirect URLs):** add:
  - `https://your-app.vercel.app/auth/callback`
  - `https://your-app.vercel.app/dashboard`
  - `http://localhost:3000/auth/callback` (local dev)

### 1.4 Private invoice storage bucket

Confirm the `invoices` bucket is **private** (not public):

- Bucket `id`/`name`: `invoices`
- `public`: `false` (enforced by `supabase/secure-invoice-storage.sql`)
- Storage policies restrict insert/select/update/delete to the authenticated user's own company folder via `get_my_company_id()`.

Verify no public read policy exists on `storage.objects` for the `invoices` bucket.

### 1.5 Load demo data (`scripts/seed-demo.sql`)

For a demo, load `scripts/seed-demo.sql` in the Supabase SQL Editor **after** `supabase-schema.sql` (and migrations). It:

- Deletes any existing `demo-agency` company (cascades to related rows)
- Inserts a fake `Demo Agency` company with fake subscriptions (Slack, Notion, Figma, AWS, Vercel, etc.)
- All data is fake — never use real personal data

**Note:** After seeding, sign up `demo@spendguard.test` on `/signup`, then link that user to the demo company (per the notice at the end of the seed file).

---

## 2. Vercel Frontend

Connect the Next.js app to Vercel and add these **Environment Variables** (Vercel Project Settings → Environment Variables):

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL (public, browser-safe) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon key (public, browser-safe) |
| `GEMINI_API_KEY` | Yes | Google Gemini API key — **server-side only**, never exposed to browser |
| `INVOICE_SERVICE_URL` | Yes (for PDF/premium extraction) | URL of the deployed invoice-service (e.g. `https://invoice-service.onrender.com`) |
| `SERVICE_API_KEY` | Yes | Shared key the frontend uses to call invoice-service (`X-API-Key` header) — **server-side only** |
| `NEXT_PUBLIC_APP_URL` | Yes | Production app URL (used for invitation links) |

- `GEMINI_API_KEY`, `SERVICE_API_KEY`, and `INVOICE_SERVICE_URL` are **server-only** env vars (do **not** prefix with `NEXT_PUBLIC_`).
- All secrets are read in server actions only (`extract-invoice.ts`, `invoice-upload.ts`) and never sent to the client.
- Redeploy after adding/editing variables.

### Build commands

- Build: `npm run build` (passes locally)
- TypeScript check: `npx tsc --noEmit` (passes locally)

---

## 3. invoice-service on Render or Railway

The invoice-service (`invoice-service/`) is a FastAPI microservice that extracts structured invoice data using NVIDIA NIM. Deploy it using its `Dockerfile`.

### 3.1 Deploy

**Render:** Create a new Web Service, connect the repo, set:
- Runtime: Docker
- Build/Dockerfile path: `invoice-service/Dockerfile`
- Port: `8000`

**Railway:** Add a service from the `invoice-service/` directory using its `Dockerfile`.

### 3.2 Environment variables

Set these in the platform dashboard:

| Variable | Required | Description |
|---|---|---|
| `NVIDIA_API_KEY` | Yes | NVIDIA NIM API key from https://build.nvidia.com |
| `NVIDIA_MODEL` | No | Default `nvidia/nemotron-3.5-super-vl-120b-a12b` |
| `SERVICE_API_KEY` | Yes | Protects `/extract` (send as `X-API-Key` header) |
| `CORS_ORIGINS` | No | Comma-separated allowed origins (e.g. `https://your-app.vercel.app`) |
| `MAX_FILE_SIZE_MB` | No | Default `10` |
| `LOG_LEVEL` | No | Default `INFO` |

All secrets (`NVIDIA_API_KEY`, `SERVICE_API_KEY`) are server-side only — never returned to the client.

### 3.3 Wire into SpendGuard

Set `INVOICE_SERVICE_URL` and `INVOICE_SERVICE_API_KEY` in the Next.js app's Vercel environment variables (same value as `SERVICE_API_KEY` above), then redeploy. The `extract-invoice` server action will call this service for both PDFs and images, falling back to Gemini when the URL is not set.

---

## 4. Post-Deploy Smoke Test Checklist

After deployment, verify end to end:

- [ ] **Signup** — create a new account on `/signup`, confirm email (if enabled), company is created automatically
- [ ] **Add subscription** — add a SaaS subscription (name, amount, cycle, renewal date) and see it on the dashboard
- [ ] **Upload invoice** — upload a PDF/PNG/JPG invoice, confirm it lands in the private `invoices` bucket and `invoice_uploads` table
- [ ] **Extraction result** — confirm extraction runs (Gemini or invoice-service) and `extraction_status` becomes `completed` with extracted data
- [ ] **Team invite** — invite a teammate from the Team page, accept the invite via the email/token link, and confirm they appear as a team member

---

## Checklist for me (post-deploy)

- [ ] Rotate NVIDIA and Gemini API keys (real keys were present in local `.env.local`)
- [ ] Run the migration in Supabase (schema + migrations incl. `fix-team-member-role-check.sql`)
- [ ] Add Vercel env vars (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `GEMINI_API_KEY`, `INVOICE_SERVICE_URL`, `SERVICE_API_KEY`)
- [ ] Deploy both services (invoice-service on Render/Railway, frontend on Vercel)
- [ ] Run `scripts/take-screenshots.ts`
- [ ] Set the GitHub repo description and topics, pin the repo
