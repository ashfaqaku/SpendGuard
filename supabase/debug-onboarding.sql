-- ============================================================
-- Debug the onboarding flow for user 90d152fd-4c48-4fa8-81a3-aab502353192
-- Run this in Supabase SQL Editor
-- ============================================================

-- 1. Check current state of this user's profile
select 'Current profile:' as check_type,
  id, email, full_name, avatar_url, company_id, created_at, updated_at
from public.profiles
where id = '90d152fd-4c48-4fa8-81a3-aab502353192';

-- 2. Check their team_members
select 'Team members:' as check_type,
  tm.id, tm.company_id, tm.user_id, tm.role, tm.accepted_at, tm.status, tm.email
from public.team_members tm
where tm.user_id = '90d152fd-4c48-4fa8-81a3-aab502353192';

-- 3. Check their company
select 'Company:' as check_type,
  c.id, c.name, c.slug, c.owner_id, c.created_at
from public.companies c
where c.id = '66e76d61-2e0e-45ce-b44f-0bfaa15d6a0e';

-- 4. Test the RPC function directly (this is what the frontend calls)
-- Note: This will fail if called as a different user or if company already exists
-- We're just checking the function exists and its definition
select 'Function test:' as check_type,
  proname, pg_get_function_arguments(oid) as args, prosrc
from pg_proc
where proname = 'signup_create_company';

-- 5. Check RLS policies on profiles
select 'RLS policies on profiles:' as check_type,
  policyname, cmd, permissive, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'profiles';

-- 6. Test if the UPDATE that frontend does would work
-- (This simulates the PATCH from line 48-55 in onboarding/page.tsx)
-- Run this AS the authenticated user to test RLS
-- update public.profiles set full_name = 'Test Name' where id = '90d152fd-4c48-4fa8-81a3-aab502353192';

-- 7. Check if there's a policy issue with the function's SECURITY DEFINER context
-- The function runs as SECURITY DEFINER (bypasses RLS), but the UPDATE inside it
-- might have issues if profiles doesn't have the row or something else
select 'Function security:' as check_type,
  proname, prosecdef as security_definer, prosecdef
from pg_proc
where proname = 'signup_create_company';