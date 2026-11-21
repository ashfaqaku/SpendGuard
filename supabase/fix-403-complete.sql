-- ============================================================
-- Complete fix for 403 on onboarding PATCH to profiles
-- Run this in Supabase SQL Editor
-- ============================================================

-- 1. First, check current state
select 'Current function:' as check_type, proname, pg_get_function_arguments(oid) as args
from pg_proc where proname = 'signup_create_company';

select 'Profiles columns:' as check_type, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name = 'profiles'
order by ordinal_position;

select 'Team_members columns:' as check_type, column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public' and table_name = 'team_members'
order by ordinal_position;

select 'RLS policies on profiles:' as check_type, policyname, cmd, qual, with_check
from pg_policies where schemaname = 'public' and tablename = 'profiles';

-- 2. Drop the buggy function
drop function if exists public.signup_create_company(uuid, text);

-- 3. Create corrected function matching PRIMARY SCHEMA (SCHEMA.md lines 328-357)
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

  -- Update profiles with company_id only (NO role column per primary schema)
  update public.profiles set company_id = v_company_id where id = p_user_id;

  return v_company_id;
end $$;

-- 4. Grant execute
grant execute on function public.signup_create_company(uuid, text) to authenticated;

-- 5. OPTIONAL: Remove role column from profiles to match primary schema exactly
-- Uncomment if you want to fully align (ensure no other code depends on it first)
-- alter table public.profiles drop column if exists role;

-- 6. OPTIONAL: Remove email column from team_members to match primary schema
-- alter table public.team_members drop column if exists email;

-- 7. Verify the fix
select 'Fixed function:' as check_type, proname, pg_get_function_arguments(oid) as args, prosrc
from pg_proc where proname = 'signup_create_company';

-- 8. Test the function manually (replace with a real user_id)
-- select public.signup_create_company('your-user-id-here', 'Test Company');