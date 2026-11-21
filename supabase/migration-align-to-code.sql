-- ============================================================
-- SpendGuard — align the live database with the application code
-- Run this ONCE in Supabase → SQL Editor. It is safe to re-run.
--
-- What it does:
--   1. Adds every column the code expects but the DB is missing
--   2. Creates the tables that do not exist yet
--   3. Replaces the recursive RLS policies (the 500 errors)
--   4. Recreates the views used by the dashboard/reports
--   5. Recreates signup_create_company() for the onboarding page
-- ============================================================

create extension if not exists "uuid-ossp";

-- ------------------------------------------------------------
-- 1. MISSING COLUMNS
-- ------------------------------------------------------------
alter table public.companies
  add column if not exists logo_url          text,
  add column if not exists subscription_plan text default 'starter',
  add column if not exists trial_ends_at     timestamptz;

alter table public.profiles
  add column if not exists role         text default 'member',
  add column if not exists is_active    boolean default true,
  add column if not exists last_login_at timestamptz;

alter table public.subscriptions
  add column if not exists amount       numeric(10,2) default 0,
  add column if not exists renewal_date date,
  add column if not exists website_url  text,
  add column if not exists logo_url     text,
  add column if not exists notes        text,
  add column if not exists waste_status text default 'active',
  add column if not exists is_active    boolean default true;

alter table public.team_members
  add column if not exists email      text,
  add column if not exists status     text default 'accepted',
  add column if not exists updated_at timestamptz default now();

-- backfill so the new columns are usable immediately
update public.subscriptions set amount       = 0        where amount is null;
update public.subscriptions set waste_status = 'active' where waste_status is null;
update public.subscriptions set is_active    = true     where is_active is null;
update public.profiles      set role         = 'member' where role is null;

update public.team_members tm
   set email = p.email
  from public.profiles p
 where tm.user_id = p.id
   and tm.email is null;

-- waste_status values the UI understands
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'subscriptions_waste_status_check'
  ) then
    alter table public.subscriptions
      add constraint subscriptions_waste_status_check
      check (waste_status in ('active','low_usage','unused')) not valid;
  end if;
end $$;

-- ------------------------------------------------------------
-- 2. MISSING TABLES
-- ------------------------------------------------------------
create table if not exists public.invitations (
    id          uuid primary key default uuid_generate_v4(),
    company_id  uuid not null references public.companies(id) on delete cascade,
    email       text not null,
    role        text default 'member' check (role in ('admin','member')),
    invited_by  uuid references public.profiles(id) on delete set null,
    token       text unique not null default uuid_generate_v4()::text,
    expires_at  timestamptz not null default (now() + interval '7 days'),
    accepted_at timestamptz,
    created_at  timestamptz default now()
);

create table if not exists public.invoice_uploads (
    id                      uuid primary key default uuid_generate_v4(),
    company_id              uuid not null references public.companies(id) on delete cascade,
    uploaded_by             uuid references public.profiles(id) on delete set null,
    file_name               text not null,
    file_url                text not null,
    file_type               text not null,
    file_size               integer,
    extracted_data          jsonb,
    extraction_status       text default 'pending'
                            check (extraction_status in ('pending','processing','completed','failed')),
    error_message           text,
    created_subscription_id uuid references public.subscriptions(id) on delete set null,
    created_at              timestamptz default now()
);

create table if not exists public.renewal_alerts (
    id              uuid primary key default uuid_generate_v4(),
    company_id      uuid not null references public.companies(id) on delete cascade,
    subscription_id uuid not null references public.subscriptions(id) on delete cascade,
    alert_type      text not null check (alert_type in ('7_days','1_day','today','overdue')),
    sent_at         timestamptz default now(),
    email_sent      boolean default false,
    created_at      timestamptz default now()
);

create table if not exists public.invoices (
    id              uuid primary key default uuid_generate_v4(),
    company_id      uuid not null references public.companies(id) on delete cascade,
    subscription_id uuid references public.subscriptions(id) on delete set null,
    vendor          text,
    amount          numeric(10,2) default 0,
    currency        text default 'USD',
    invoice_date    date,
    due_date        date,
    status          text default 'pending',
    file_url        text,
    notes           text,
    created_at      timestamptz default now(),
    updated_at      timestamptz default now()
);

-- ------------------------------------------------------------
-- 3. HELPER FUNCTIONS
-- SECURITY DEFINER => they bypass RLS, which is what stops the
-- "infinite recursion detected in policy" errors.
-- ------------------------------------------------------------
create or replace function public.get_my_company_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select company_id from public.profiles where id = auth.uid();
$$;

create or replace function public.get_my_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.get_user_company_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select company_id from public.profiles where id = auth.uid();
$$;

-- ------------------------------------------------------------
-- 4. RLS: drop every existing policy, then recreate a safe set
-- ------------------------------------------------------------
alter table public.companies       enable row level security;
alter table public.profiles        enable row level security;
alter table public.subscriptions   enable row level security;
alter table public.team_members    enable row level security;
alter table public.invitations     enable row level security;
alter table public.invoice_uploads enable row level security;
alter table public.renewal_alerts  enable row level security;
alter table public.invoices        enable row level security;

do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public'
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- profiles
create policy "profiles_select" on public.profiles
  for select using (id = auth.uid() or company_id = public.get_my_company_id());

create policy "profiles_insert_self" on public.profiles
  for insert with check (id = auth.uid());

create policy "profiles_update_self" on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid());

-- companies
create policy "companies_select" on public.companies
  for select using (id = public.get_my_company_id());

create policy "companies_update_admin" on public.companies
  for update using (
    owner_id = auth.uid() or public.get_my_role() in ('owner','admin')
  );

-- subscriptions
create policy "subscriptions_select" on public.subscriptions
  for select using (company_id = public.get_my_company_id());

create policy "subscriptions_insert_admin" on public.subscriptions
  for insert with check (
    company_id = public.get_my_company_id()
    and public.get_my_role() in ('owner','admin')
  );

create policy "subscriptions_update_admin" on public.subscriptions
  for update using (
    company_id = public.get_my_company_id()
    and public.get_my_role() in ('owner','admin')
  );

create policy "subscriptions_delete_admin" on public.subscriptions
  for delete using (
    company_id = public.get_my_company_id()
    and public.get_my_role() in ('owner','admin')
  );

-- team_members
create policy "team_members_select" on public.team_members
  for select using (company_id = public.get_my_company_id());

create policy "team_members_manage_admin" on public.team_members
  for all using (
    company_id = public.get_my_company_id()
    and public.get_my_role() in ('owner','admin')
  )
  with check (
    company_id = public.get_my_company_id()
    and public.get_my_role() in ('owner','admin')
  );

-- invitations
create policy "invitations_select" on public.invitations
  for select using (company_id = public.get_my_company_id());

create policy "invitations_manage_admin" on public.invitations
  for all using (
    company_id = public.get_my_company_id()
    and public.get_my_role() in ('owner','admin')
  )
  with check (
    company_id = public.get_my_company_id()
    and public.get_my_role() in ('owner','admin')
  );

-- invoice_uploads
create policy "invoice_uploads_select" on public.invoice_uploads
  for select using (company_id = public.get_my_company_id());

create policy "invoice_uploads_manage_admin" on public.invoice_uploads
  for all using (
    company_id = public.get_my_company_id()
    and public.get_my_role() in ('owner','admin')
  )
  with check (
    company_id = public.get_my_company_id()
    and public.get_my_role() in ('owner','admin')
  );

-- renewal_alerts
create policy "renewal_alerts_select" on public.renewal_alerts
  for select using (company_id = public.get_my_company_id());

-- invoices
create policy "invoices_select" on public.invoices
  for select using (company_id = public.get_my_company_id());

create policy "invoices_manage_admin" on public.invoices
  for all using (
    company_id = public.get_my_company_id()
    and public.get_my_role() in ('owner','admin')
  )
  with check (
    company_id = public.get_my_company_id()
    and public.get_my_role() in ('owner','admin')
  );

-- ------------------------------------------------------------
-- 5. VIEWS (dashboard + reports read from these)
-- ------------------------------------------------------------
create or replace view public.company_monthly_spend as
select
    s.company_id,
    sum(case
          when s.billing_cycle = 'monthly' then s.amount
          when s.billing_cycle = 'yearly'  then s.amount / 12
          else 0
        end) as total_monthly_spend,
    count(*) filter (where s.is_active = true) as active_tools_count,
    count(*) filter (
      where s.waste_status in ('low_usage','unused') and s.is_active = true
    ) as wasted_tools_count,
    sum(case
          when s.waste_status in ('low_usage','unused') and s.billing_cycle = 'monthly' then s.amount
          when s.waste_status in ('low_usage','unused') and s.billing_cycle = 'yearly'  then s.amount / 12
          else 0
        end) as estimated_monthly_waste
from public.subscriptions s
group by s.company_id;

create or replace view public.upcoming_renewals as
select
    s.id,
    s.company_id,
    s.name,
    s.amount,
    s.currency,
    s.billing_cycle,
    s.renewal_date,
    s.category,
    s.logo_url,
    case
      when s.renewal_date <= current_date then 'overdue'
      when s.renewal_date <= current_date + interval '1 day'  then 'today'
      when s.renewal_date <= current_date + interval '7 days' then '7_days'
      else '30_days'
    end as alert_level
from public.subscriptions s
where s.is_active = true
  and s.renewal_date <= current_date + interval '30 days'
order by s.renewal_date asc;

-- ------------------------------------------------------------
-- 6. RPC used by src/app/onboarding/page.tsx
-- ------------------------------------------------------------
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
  v_slug       text;
  v_email      text;
begin
  if auth.uid() is not null and auth.uid() <> p_user_id then
    raise exception 'Unauthorized';
  end if;

  if coalesce(trim(p_company_name), '') = '' then
    raise exception 'Company name is required';
  end if;

  select email into v_email from auth.users where id = p_user_id;

  v_slug := lower(regexp_replace(p_company_name, '[^a-zA-Z0-9]+', '-', 'g'))
            || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);

  insert into public.companies (name, slug, owner_id)
  values (p_company_name, v_slug, p_user_id)
  returning id into v_company_id;

  insert into public.profiles (id, company_id, email, role)
  values (p_user_id, v_company_id, coalesce(v_email, ''), 'owner')
  on conflict (id) do update
    set company_id = excluded.company_id,
        role       = 'owner',
        updated_at = now();

  insert into public.team_members (company_id, user_id, email, role, accepted_at, status)
  values (v_company_id, p_user_id, coalesce(v_email, ''), 'admin', now(), 'accepted')
  on conflict do nothing;

  return v_company_id;
end;
$$;

grant execute on function public.signup_create_company(uuid, text) to authenticated;
grant execute on function public.get_my_company_id() to authenticated;
grant execute on function public.get_my_role() to authenticated;

-- ------------------------------------------------------------
-- 7. SELF-CHECK — the SQL Editor shows this as the result
--    Expected: new_tables = 4 | has_amount = 1 | has_new_policy = 1
--    If you see 0, 0, 0 you ran this against the WRONG project.
-- ------------------------------------------------------------
select
  (select count(*) from information_schema.tables
     where table_schema = 'public'
       and table_name in ('invitations','invoice_uploads','renewal_alerts','invoices')) as new_tables,
  (select count(*) from information_schema.columns
     where table_schema = 'public'
       and table_name = 'subscriptions'
       and column_name = 'amount') as has_amount,
  (select count(*) from pg_policies
     where schemaname = 'public'
       and policyname = 'companies_select') as has_new_policy;
