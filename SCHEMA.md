# SpendGuard - Database Schema (Phase 1)

## Updated Schema with 3 Changes

```sql
-- ============================================
-- EXTENSIONS
-- ============================================
create extension if not exists "uuid-ossp";
create extension if not exists "pgcrypto";

-- ============================================
-- PROFILES (extends Supabase auth.users)
-- CHANGE 1: Removed `role` column - role is now company-scoped in team_members
-- ============================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  avatar_url text,
  company_id uuid, -- FK added after companies table
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================
-- COMPANIES
-- ============================================
create table public.companies (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  slug text not null unique,
  owner_id uuid not null references auth.users(id) on delete restrict,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  plan text not null default 'free' check (plan in ('free', 'pro', 'enterprise')),
  subscription_status text not null default 'inactive' check (subscription_status in ('active', 'inactive', 'past_due', 'canceled', 'trialing')),
  subscription_current_period_end timestamptz,
  settings jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Add FK from profiles to companies (after companies exists)
alter table public.profiles
  add constraint profiles_company_id_fkey
  foreign key (company_id) references public.companies(id) on delete set null;

-- ============================================
-- SUBSCRIPTIONS (SaaS subscriptions tracked by company)
-- CHANGE 2: Added check constraint on category
-- ============================================
create table public.subscriptions (
  id uuid primary key default uuid_generate_v4(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,              -- e.g., "Slack", "Notion", "AWS"
  category text not null check (category in ('AI Tools','Marketing','Productivity','Design','Infrastructure','Communication','Other')),
  billing_cycle text not null check (billing_cycle in ('monthly', 'yearly', 'quarterly')),
  amount_cents integer not null,   -- stored in cents (USD)
  currency text not null default 'USD',
  next_billing_date date not null,
  status text not null default 'active' check (status in ('active', 'canceled', 'past_due', 'paused')),
  metadata jsonb not null default '{}', -- flexible: seats, tier, contract_url, etc.
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================
-- TEAM_MEMBERS (company-scoped team management)
-- Role lives here (owner, admin, member, viewer)
-- ============================================
create table public.team_members (
  id uuid primary key default uuid_generate_v4(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member', 'viewer')),
  invited_by uuid references auth.users(id) on delete set null,
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (company_id, user_id)
);

-- ============================================
-- INDEXES
-- ============================================
create index idx_profiles_company_id on public.profiles(company_id);
create index idx_companies_owner_id on public.companies(owner_id);
create index idx_subscriptions_company_id on public.subscriptions(company_id);
create index idx_subscriptions_next_billing_date on public.subscriptions(next_billing_date);
create index idx_team_members_company_id on public.team_members(company_id);
create index idx_team_members_user_id on public.team_members(user_id);

-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.subscriptions enable row level security;
alter table public.team_members enable row level security;

-- ----------------------------------------------------
-- PROFILES POLICIES
-- ----------------------------------------------------
-- Users can view their own profile
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

-- Users can update their own profile
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Company members can view profiles in their company
create policy "profiles_select_company"
  on public.profiles for select
  using (
    company_id in (
      select company_id from public.team_members
      where user_id = auth.uid() and accepted_at is not null
    )
  );

-- ----------------------------------------------------
-- COMPANIES POLICIES
-- ----------------------------------------------------
-- Owner can view their company
create policy "companies_select_owner"
  on public.companies for select
  using (auth.uid() = owner_id);

-- Team members can view their company
create policy "companies_select_member"
  on public.companies for select
  using (
    id in (
      select company_id from public.team_members
      where user_id = auth.uid() and accepted_at is not null
    )
  );

-- Only owner can update company
create policy "companies_update_owner"
  on public.companies for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- Only owner can insert (create company during signup)
create policy "companies_insert_owner"
  on public.companies for insert
  with check (auth.uid() = owner_id);

-- ----------------------------------------------------
-- SUBSCRIPTIONS POLICIES
-- ----------------------------------------------------
-- Company members can view subscriptions
create policy "subscriptions_select_member"
  on public.subscriptions for select
  using (
    company_id in (
      select company_id from public.team_members
      where user_id = auth.uid() and accepted_at is not null
    )
  );

-- Admins/owners can insert subscriptions
create policy "subscriptions_insert_admin"
  on public.subscriptions for insert
  with check (
    company_id in (
      select company_id from public.team_members
      where user_id = auth.uid() 
        and accepted_at is not null
        and role in ('owner', 'admin')
    )
  );

-- Admins/owners can update subscriptions
create policy "subscriptions_update_admin"
  on public.subscriptions for update
  using (
    company_id in (
      select company_id from public.team_members
      where user_id = auth.uid() 
        and accepted_at is not null
        and role in ('owner', 'admin')
    )
  )
  with check (
    company_id in (
      select company_id from public.team_members
      where user_id = auth.uid() 
        and accepted_at is not null
        and role in ('owner', 'admin')
    )
  );

-- Admins/owners can delete subscriptions
create policy "subscriptions_delete_admin"
  on public.subscriptions for delete
  using (
    company_id in (
      select company_id from public.team_members
      where user_id = auth.uid() 
        and accepted_at is not null
        and role in ('owner', 'admin')
    )
  );

-- ----------------------------------------------------
-- TEAM_MEMBERS POLICIES
-- ----------------------------------------------------
-- Company members can view team members
create policy "team_members_select_member"
  on public.team_members for select
  using (
    company_id in (
      select company_id from public.team_members
      where user_id = auth.uid() and accepted_at is not null
    )
  );

-- Admins/owners can insert (invite) team members
create policy "team_members_insert_admin"
  on public.team_members for insert
  with check (
    company_id in (
      select company_id from public.team_members
      where user_id = auth.uid() 
        and accepted_at is not null
        and role in ('owner', 'admin')
    )
  );

-- Admins/owners can update team member roles
create policy "team_members_update_admin"
  on public.team_members for update
  using (
    company_id in (
      select company_id from public.team_members
      where user_id = auth.uid() 
        and accepted_at is not null
        and role in ('owner', 'admin')
    )
  )
  with check (
    company_id in (
      select company_id from public.team_members
      where user_id = auth.uid() 
        and accepted_at is not null
        and role in ('owner', 'admin')
    )
  );

-- Admins/owners can delete (remove) team members
create policy "team_members_delete_admin"
  on public.team_members for delete
  using (
    company_id in (
      select company_id from public.team_members
      where user_id = auth.uid() 
        and accepted_at is not null
        and role in ('owner', 'admin')
    )
  );

-- Users can accept their own invitation
create policy "team_members_accept_own"
  on public.team_members for update
  using (auth.uid() = user_id and accepted_at is null)
  with check (auth.uid() = user_id and accepted_at is not null);

-- ============================================
-- TRIGGERS: updated_at auto-update
-- ============================================
create or replace function public.handle_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

create trigger companies_updated_at
  before update on public.companies
  for each row execute function public.handle_updated_at();

create trigger subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.handle_updated_at();

create trigger team_members_updated_at
  before update on public.team_members
  for each row execute function public.handle_updated_at();

-- ============================================
-- TRIGGER: Auto-create profile on signup
-- ============================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================
-- RPC: Atomic company creation on signup
-- SECURITY DEFINER to bypass RLS, with auth.uid() guard
-- ============================================
create or replace function public.signup_create_company(
  p_user_id uuid,
  p_company_name text
) returns uuid language plpgsql security definer as $$
declare
  v_company_id uuid;
  v_slug text;
begin
  -- Security guard: only the authenticated user can call this for themselves
  if auth.uid() is not null and auth.uid() != p_user_id then
    raise exception 'Unauthorized';
  end if;

  -- Generate unique slug
  v_slug := lower(regexp_replace(p_company_name, '[^a-z0-9]+', '-', 'g'))
           || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);

  -- Atomic transaction block
  insert into public.companies (name, slug, owner_id)
  values (p_company_name, v_slug, p_user_id)
  returning id into v_company_id;

  insert into public.team_members (company_id, user_id, role, accepted_at)
  values (v_company_id, p_user_id, 'owner', now());

  update public.profiles set company_id = v_company_id where id = p_user_id;

  return v_company_id;
end $$;
```

---

## CHANGE 3: Signup Flow Plan

### Problem
When a new user signs up, they need:
1. A `profiles` row (handled by trigger ✅)
2. A `companies` row (their own company)
3. A `team_members` row linking them as `owner` of that company

### Solution: Server Action (Recommended over Trigger)

**Why Server Action over Trigger?**
- Triggers on `auth.users` run with `SECURITY DEFINER` but can't easily return the new `company_id` to the client
- Server action gives full control, better error handling, and can redirect after success
- Cleaner separation: Auth = Supabase, Business Logic = App

### Flow

```
User submits signup form
       │
       ▼
Server Action: signUpAction(email, password, companyName)
       │
       ├─► supabase.auth.signUp({ email, password, options: { data: { full_name } } })
       │
       ├─► If success & user confirmed (or email confirmation disabled):
       │     ├─► Create company: insert into companies (name, slug, owner_id)
       │     ├─► Get company_id
       │     ├─► Insert team_members (company_id, user_id, role='owner', accepted_at=now())
       │     ├─► Update profiles set company_id = company_id where id = user_id
       │     └─► Return { success: true, redirectTo: '/dashboard' }
       │
       └─► If error: return { error: string }
```

### Server Action Signature

```typescript
// lib/auth/actions.ts
export async function signUpAction(formData: FormData): Promise<ActionResult> {
  const email = formData.get('email') as string;
  const password = formData.get('password') as string;
  const companyName = formData.get('companyName') as string;
  // ... implementation
}

export async function signInAction(formData: FormData): Promise<ActionResult> { ... }
export async function signOutAction(): Promise<void> { ... }
export async function signInWithOAuthAction(provider: 'google'): Promise<void> { ... }
```

### Slug Generation
```typescript
function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(^-+|-+$/g, '')
    + '-' + Math.random().toString(36).slice(2, 6);
}
```

### Redirect After Signup
- If email confirmation **enabled**: redirect to `/check-email` page
- If email confirmation **disabled**: redirect to `/dashboard` (company created immediately)

---

## Summary of Changes

| # | Change | Status |
|---|--------|--------|
| 1 | Removed `role` from `profiles` | ✅ Done |
| 2 | Added `category` check constraint on `subscriptions` | ✅ Done |
| 3 | Signup flow: Server action + RPC creates company + team_member (owner) | ✅ Done |

---

**Approve this updated schema + signup flow plan to proceed with Phase 1 implementation.**

---

# CHANGE 4: ❌ SUPERSEDED — live DB verified, see correction below

> **CORRECTION (verified against the live database):**
> This section was written *before* the live DB was probed. In reality the live DB
> has **`profiles`** and **no `users` table**, so:
> - the application code was moved to `profiles` (15 references),
> - the runnable migration is **`supabase/migration-align-to-code.sql`**,
> - the `users`-based SQL below is **obsolete** — do not run it.
>
> Everything below this line is kept for history only.
>
> ---
>
> # CHANGE 4 (obsolete): Align with the ACTUAL deployed schema (`users`, not `profiles`)

> **WARNING — read before running anything from this document.**
> The sections above describe a *proposed* redesign. The deployed schema in
> `supabase-schema.sql` is different in three important ways:
>
> | SCHEMA.md (proposal) | Deployed schema (reality) |
> |---|---|
> | table `profiles` | table **`users`** |
> | `companies.owner_id` | ❌ **no** `owner_id` column |
> | `team_members.role = 'owner'` | ✅ CHECK allows `'owner'`, `'admin'`, `'member'`, `'viewer'` (see `supabase/fix-team-member-role-check.sql`) |
> | trigger `handle_new_user` on `auth.users` | ❌ **no such trigger** |
>
> The application code has been aligned to the deployed schema: every
> `supabase.from("profiles")` was changed to `.from("users")`.

## SQL to run in Supabase SQL Editor

This is the **corrected** `signup_create_company` function — it matches the
real tables and is what `src/app/onboarding/page.tsx` calls today.

```sql
create or replace function public.signup_create_company(
  p_user_id uuid,
  p_company_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
  v_slug text;
  v_email text;
begin
  -- only the authenticated user may provision their own company
  if auth.uid() is not null and auth.uid() <> p_user_id then
    raise exception 'Unauthorized';
  end if;

  if coalesce(trim(p_company_name), '') = '' then
    raise exception 'Company name is required';
  end if;

  select email into v_email from auth.users where id = p_user_id;

  v_slug := lower(regexp_replace(p_company_name, '[^a-zA-Z0-9]+', '-', 'g'))
            || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);

  insert into public.companies (name, slug)
  values (p_company_name, v_slug)
  returning id into v_company_id;

  -- no auth.users trigger exists, so create the app user row here
  insert into public.users (id, company_id, email, role)
  values (p_user_id, v_company_id, coalesce(v_email, ''), 'owner')
  on conflict (id) do update
    set company_id = excluded.company_id,
        updated_at = now();

  insert into public.team_members (company_id, user_id, email, role, accepted_at, status)
  values (v_company_id, p_user_id, coalesce(v_email, ''), 'admin', now(), 'accepted')
  on conflict (company_id, email) do nothing;

  return v_company_id;
end;
$$;

grant execute on function public.signup_create_company(uuid, text) to authenticated;
```

### What it does

1. Validates the caller (can only create their **own** company)
2. Inserts a `companies` row with a unique slug
3. **Upserts** the `public.users` row with `company_id` + `role='owner'`
   (this is the step that was missing — without it the dashboard has no user row)
4. Adds the creator to `team_members` as `admin` (the only allowed elevated role)

### Why not the `handle_new_user` trigger from above?

It writes to `profiles`, which does not exist in the deployed schema. If you ever
run the trigger section as written, signup will fail with
`relation "public.profiles" does not exist`.