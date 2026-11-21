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
Phase 1 (DB Schema) aur Phase 2 (Auth) mukammal ho chuke hain. 
Abhi hum Phase 3 (Dashboard UI aur Subscriptions CRUD) par kaam kar rahe hain. 
Mera maqsad sirf mojooda errors ko fix karna hai. Jab tak main specifically na bolun, koi naya feature nahi banana hai.

## Target Audience
Small digital agencies (5-50 people). English interface.