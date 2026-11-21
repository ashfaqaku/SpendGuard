-- ============================================================
-- Fix 403 Forbidden on onboarding: align signup_create_company with primary schema
-- Run this in Supabase SQL Editor
-- ============================================================

-- 1. Drop the old function
drop function if exists public.signup_create_company(uuid, text);

-- 2. Create corrected function matching primary schema (SCHEMA.md lines 328-357)
-- Key differences from migration version:
--   - NO 'role' column in profiles insert/update (role lives in team_members only)
--   - team_members role = 'owner' (not 'admin')
--   - NO email column in team_members (schema doesn't have it)
--   - Simple profiles update (only company_id)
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

  -- Validate company name
  if coalesce(trim(p_company_name), '') = '' then
    raise exception 'Company name is required';
  end if;

  -- Generate unique slug
  v_slug := lower(regexp_replace(p_company_name, '[^a-z0-9]+', '-', 'g'))
           || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 6);

  -- Atomic transaction: create company with owner_id
  insert into public.companies (name, slug, owner_id)
  values (p_company_name, v_slug, p_user_id)
  returning id into v_company_id;

  -- Add user as owner in team_members (role lives here per CHANGE 1)
  insert into public.team_members (company_id, user_id, role, accepted_at)
  values (v_company_id, p_user_id, 'owner', now());

  -- Update profiles with company_id only (no role column per primary schema)
  update public.profiles set company_id = v_company_id where id = p_user_id;

  return v_company_id;
end $$;

-- 3. Grant execute to authenticated users
grant execute on function public.signup_create_company(uuid, text) to authenticated;

-- 4. OPTIONAL: Remove the 'role' column from profiles if you want to match primary schema exactly
-- (Only run this if you're sure no other code depends on it)
-- alter table public.profiles drop column if exists role;

-- 5. Verify the function
select
  proname as function_name,
  pg_get_function_arguments(oid) as arguments,
  prosrc as source
from pg_proc
where proname = 'signup_create_company';