# SpendGuard

Track, manage, and optimize your SaaS subscriptions. Detect waste and never miss a renewal.

[![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=nextdotjs)](https://nextjs.org)
[![Supabase](https://img.shields.io/badge/Supabase-DB%2FAuth-green?logo=supabase)](https://supabase.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-CSS-06b6d4?logo=tailwindcss)](https://tailwindcss.com)
[![FastAPI](https://img.shields.io/badge/FastAPI-Python-009688?logo=fastapi)](https://fastapi.tiangolo.com)
[![NVIDIA NIM](https://img.shields.io/badge/NVIDIA%20NIM-API-red?logo=nvidia)](https://build.nvidia.com)

## The problem

Small digital agencies and teams subscribe to dozens of SaaS tools — Slack, Notion, Figma, AWS, Vercel, and more. Renewals sneak up, unused seats pile up, and no one knows the true monthly spend until the credit card statement arrives.

## Who it's for

- **Digital agencies (5–50 people)** tracking client-facing tool costs
- **Engineering teams** managing infrastructure and SaaS spend
- **Finance/ops folks** who need a clear view of recurring software expenses

## Features (implemented)

Only features present in the code are listed below.

- **Multi-tenant SaaS** — companies, team members, and invitations with Row Level Security (RLS) per company
- **Authentication** — email/password login, signup, forgot/reset password via Supabase Auth
- **Dashboard** — monthly spend, active tools, estimated waste, upcoming renewals
- **Subscriptions** — add, edit, categorize, set waste status (active / low_usage / unused), renewal tracking
- **Reports** — monthly spend trend, spend by category, waste breakdown, renewal calendar
- **Team management** — invite members (admin/member), pending invitations, role changes, remove members
- **Invoice upload** — PDF/PNG/JPG upload (9 MB), server-side validation (MIME, extension, magic bytes), private Supabase Storage
- **AI invoice extraction** — Google Gemini (images, fallback path) or the Python invoice-service microservice (NVIDIA NIM) for PDFs and images when `INVOICE_SERVICE_URL` is set; creates subscriptions from extracted data
- **Settings** — profile, company, notifications, billing page (Stripe UI placeholder only)

> **Stripe is planned, not implemented.** There is no Stripe SDK, no webhook, and no payment flow in the code. The Billing tab in Settings shows plan cards and a "Coming Soon" button only.
>
> Email renewal alerts are also planned but not implemented.

## What I built

SpendGuard is a SaaS spend-management tool for small digital agencies. It lets a team track every subscription in one place, flag wasted spend (low-usage and unused tools), and get ahead of renewals. Team members can be invited with roles, and invoices can be uploaded for AI-powered extraction — Google Gemini handles images in the fallback path, while the Python invoice-service (FastAPI + NVIDIA NIM) handles both PDFs and images when configured. Payments via Stripe are planned but not yet wired up.

## Architecture

```mermaid
flowchart TD
    subgraph Client["Client (Next.js 14, App Router)"]
        UI[Pages: Login, Dashboard, Subscriptions, Reports, Team, Invoices]
        SA[Server Actions: upload, extract, invite]
    end

    subgraph Supabase["Supabase"]
        AUTH[Auth]
        DB[(PostgreSQL + RLS)]
        STG[Storage: invoices bucket]
    end

    subgraph InvoiceService["Python invoice-service (FastAPI)"]
        EXTRACT[POST /extract]
        NVIDIA[NVIDIA NIM LLM]
    end

    UI --> SA
    SA --> AUTH
    SA --> DB
    SA --> STG
    SA -.->|when INVOICE_SERVICE_URL set| EXTRACT
    EXTRACT --> NVIDIA
    NVIDIA -->|vendor, total, dates, line items| EXTRACT
```

## Tech stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 14 (App Router), TypeScript |
| Styling | Tailwind CSS + Shadcn UI |
| Database / Auth | Supabase (PostgreSQL, RLS) |
| Payments | Stripe (planned, not wired) |
| AI extraction | Google Gemini (built-in, images fallback) or Python service → NVIDIA NIM (PDFs + images) |
| Microservice | FastAPI, Pydantic, pdfplumber, OpenAI SDK |
| Charts | Recharts |
| Deployment | Vercel (frontend), Render / Railway / Fly.io (Python service) |

## Database & security

- Every table has **Row Level Security (RLS)** enabled.
- Policies are scoped to the user's `company_id`, so tenants can never see each other's data.
- Roles enforced at the DB level: `owner`, `admin`, `member`, `viewer`. Run `supabase/fix-team-member-role-check.sql` so `team_members.role` and `invitations.role` allow all four roles.
- `signup_create_company()` is a `SECURITY DEFINER` function with `SET search_path = public` that creates a user's company on signup.
- Server actions validate auth, file type, file size (9 MB), MIME type, extension, and magic bytes. API keys never reach the client.
- Security headers: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.

## Screenshots

Place screenshots in `docs/screenshots/`. A `.gitkeep` is committed so the empty folder is tracked.

| Page | Placeholder | Alt text |
|------|-------------|----------|
| Login | `docs/screenshots/login.png` | SpendGuard login page |
| Dashboard | `docs/screenshots/dashboard.png` | SpendGuard dashboard with spend stats |
| Subscriptions list | `docs/screenshots/subscriptions.png` | Subscriptions list with waste status |
| Reports | `docs/screenshots/reports.png` | Spend reports and charts |
| Team management | `docs/screenshots/team.png` | Team members and invitations |
| Invoice upload result | `docs/screenshots/invoice-upload.png` | Invoice upload and AI extraction preview |

Take your own screenshots with Playwright:

```bash
# From the repo root
npm install -D playwright @playwright/test
npx playwright install chromium
npx playwright test scripts/take-screenshots.ts
```

See `scripts/take-screenshots.ts` for a ready-to-use script that logs into a demo account and saves the images.

## Live demo

- **URL:** `https://spendguard.vercel.app` (placeholder — deploy your own)
- **Demo credentials:** see `DEPLOY.md` / Supabase dashboard (do not reuse real passwords)

## Getting started

### Prerequisites

- Node.js 18+ and npm
- Python 3.11+ (for the invoice microservice)
- A Supabase project
- (Optional) A NVIDIA NIM API key from https://build.nvidia.com

### 1. Clone

```bash
git clone <your-fork>
cd SpendGuard
```

### 2. Install (Next.js)

```bash
npm install
```

### 3. Environment setup

Copy `.env.example` to `.env.local` and fill in your values:

```bash
cp .env.example .env.local
```

Required variables:

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (public) |
| `GEMINI_API_KEY` | Google Gemini API key (for built-in image extraction fallback) |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` |

Optional (for the Python microservice):

| Variable | Description |
|----------|-------------|
| `INVOICE_SERVICE_URL` | URL of the deployed invoice-service |
| `INVOICE_SERVICE_API_KEY` | Service API key (matches `SERVICE_API_KEY`) |

### 4. Supabase schema

Run `supabase-schema.sql` in your Supabase SQL Editor to create all tables, RLS policies, views, and the `signup_create_company` RPC.

Then run `supabase/fix-team-member-role-check.sql` so the `team_members.role` and `invitations.role` CHECK constraints allow `owner` and `viewer` in addition to `admin` and `member`.

### 5. Run Next.js

```bash
npm run dev
```

Open `http://localhost:3000`.

### 6. Run the invoice microservice

```bash
cd invoice-service
cp .env.example .env   # fill in NVIDIA_API_KEY and SERVICE_API_KEY
pip install -r requirements.txt
uvicorn main:app --reload
```

Then set `INVOICE_SERVICE_URL` and `INVOICE_SERVICE_API_KEY` in your Next.js `.env.local` and restart.

### 7. Run tests

- Next.js type check: `npx tsc --noEmit`
- Next.js lint: `npm run lint`
- Python tests: `cd invoice-service && pip install pytest && python -m pytest -q`

## Deployment

### Frontend (Vercel)

1. Push this repo to GitHub.
2. Import it in Vercel (Framework preset: Next.js).
3. Add the environment variables from the table above.
4. Deploy.

### Python service (Render / Railway / Fly.io)

1. Push the `invoice-service/` folder (or the whole repo) to GitHub.
2. Deploy using the included `Dockerfile` or the `requirements.txt` + `uvicorn main:app` start command.
3. Set the environment variables (see `invoice-service/.env.example`).
4. Copy the service URL into Next.js as `INVOICE_SERVICE_URL`.

### Supabase OAuth redirect URLs

In the Supabase dashboard → Authentication → URL Configuration, add:

- Site URL: `https://your-app.vercel.app`
- Redirect URLs: `https://your-app.vercel.app/auth/callback`

See `DEPLOY.md` for step-by-step production deployment instructions.

## Roadmap

- [x] `owner` / `viewer` roles allowed at the DB level (see `supabase/fix-team-member-role-check.sql`)
- [ ] Stripe payments + billing (planned; env vars are commented out)
- [ ] Email renewal alerts (Resend)

## License

MIT
