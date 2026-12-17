# SpendGuard - Project Context (MVP)

## Stack
- Next.js 14 App Router + TypeScript + Tailwind + Shadcn UI
- Supabase (DB/Auth), Stripe (Payments), Recharts, NVIDIA API (AI)

## Critical Rules (Never break these)
- Never use `any` type. Use `unknown` or specific types.
- Never write custom CSS; use Tailwind or Shadcn components only.
- Never hardcode API keys. Use .env.local and process.env.
- Always write code in small chunks (max 30 lines per function/edit).
- For DB, use Supabase client. Never write raw SQL.

## Current Phase
All 5 phases complete. Deployment phase in progress.

## Project Progress (Completed)

**Completed Work:**
- **Database Migration:** New tables created (`invitations`, `invoice_uploads`, `renewal_alerts`, `invoices`), missing columns added to `companies`, `profiles`, `subscriptions`, `team_members`, RLS policies replaced, views created (`company_monthly_spend`, `upcoming_renewals`), `signup_create_company()` function recreated.
- **Invoice Upload:** Server action `uploadInvoice(formData: FormData)` implemented with FormData-based file upload, file validation (MIME, extension, magic bytes, 9MB size limit), Supabase Storage (private `invoices` bucket), database insert into `invoice_uploads`, orphaned file cleanup on DB failure. Upload now working (`stage_db_insert_success` confirmed).
- **Companies Table Cleanup:** Duplicate companies removed. Only 1 company remains: `test` (`3b0c5e41-da47-4f4f-a33a-0e7c614016b4`).
- **Dashboard & Subscriptions Pages:** UI structure ready (Upload tab, History tab, AI Extraction Preview demo, subscription creation from extraction).
- **AI Invoice Extraction (Phase 4):** New server action `extract-invoice.ts` implemented using Google Gemini. Build passes successfully.
  - **OCR + Structured JSON extraction:** Google Gemini `gemini-2.5-flash` via `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent`
  - **Auth:** API key as query parameter `?key=GEMINI_API_KEY`
  - **Flow:** Upload → Storage fetch → Gemini image input + JSON prompt → Save to `invoice_uploads.extracted_data` + `extraction_status = "completed"`
  - **Triggered automatically** after successful invoice upload (non-blocking, fire-and-forget with `.catch()` + toast on error)
  - **Note:** PDF files are not supported for extraction yet — users should upload PNG/JPG images.
- **Team Invitation System (Phase 5):** Complete and tested end-to-end.
  - **Server actions:** `sendInvitation()` and `acceptInvitation()` in `src/app/actions/`
  - **Public page:** `src/app/auth/accept-invitation/page.tsx` for invitation acceptance
  - **Team page:** `src/app/dashboard/team/page.tsx` with Invite Member form + pending invitations list
  - **RLS policies:** `team_members_insert`, `invitations_update_accept` added
  - **Verified:** Invitation sent → accepted → member added to `team_members` with `status: accepted`

**Pending Issues:**
- **`subscriptions` table GRANT permission missing:** Need to grant INSERT/SELECT/UPDATE/DELETE on `public.subscriptions` to authenticated role in production Supabase.
- **GRANT permissions on `team_members`, `invitations`, `profiles`:** Required for production database.
- **Role CHECK widened:** Run `supabase/fix-team-member-role-check.sql` so `team_members.role` and `invitations.role` allow `owner`/`viewer` in addition to `admin`/`member` (docs and app already reference all four roles).
- No new features to be implemented unless specifically requested.

**Key IDs:**
- User ID: `90d152fd-4c48-4fa8-81a3-aab502353192`
- Company ID: `3b0c5e41-da47-4f4f-a33a-0e7c614016b4` (company name: "test")

**Next Step:** Deploy to Vercel with production environment variables and Supabase production settings.

## Deployment Notes
- Target platform: Vercel
- Required env vars: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, GEMINI_API_KEY, NEXT_PUBLIC_APP_URL
- Run `supabase/grant-table-permissions.sql` in production Supabase SQL Editor before deploying
- Build command: `npm run build` (passes locally)
- TypeScript check: `npx tsc --noEmit` (passes locally)

## Target Audience
Small digital agencies (5-50 people). English interface.

## Target Audience
Small digital agencies (5-50 people). English interface.