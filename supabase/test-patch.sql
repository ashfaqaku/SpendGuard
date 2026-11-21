-- ============================================================
-- Test if the PATCH to profiles works (simulate frontend)
-- Run this in Supabase SQL Editor
-- ============================================================

-- 1. First check if we can manually do the update as the user would
-- (This simulates what the frontend does: update full_name)
-- Note: This runs as the SQL Editor user, not the frontend user
-- So it might not test RLS correctly

-- 2. Check current RLS policy again
select 'profiles_update_self policy:' as check_type, *
from pg_policies
where schemaname = 'public' and tablename = 'profiles' and policyname = 'profiles_update_self';

-- 3. The key issue: the frontend uses the anon key with user's JWT
-- The policy checks auth.uid() = id
-- Let's verify the user's auth.uid() matches their profile id

-- 4. Check if there's a problem with the function's UPDATE
-- The function does: update public.profiles set company_id = v_company_id where id = p_user_id;
-- This runs as SECURITY DEFINER (bypasses RLS)
-- But the frontend's subsequent PATCH runs with user's JWT (subject to RLS)

-- 5. Let's test: if we call the RPC as this user, what happens?
-- We can't easily test this in SQL Editor without the user's JWT
-- But we can check if the function works by looking at its logic

-- 6. Check if the user already has onboarding completed
-- They have company_id set, so maybe they're re-running onboarding?

-- 7. The real test: try to update full_name as the user would
-- This needs to be done from the frontend, but we can check the policy logic:
-- Policy: using (id = auth.uid()) with check (id = auth.uid())
-- This means: the row's id must equal the JWT's sub claim

-- 8. Check auth.users for this user
select 'Auth user:' as check_type, id, email, created_at
from auth.users
where id = '90d152fd-4c48-4fa8-81a3-aab502353192';

-- 9. If the issue is that the user is already onboarded, the onboarding page
-- should redirect to dashboard instead of showing the form
-- Check the onboarding page logic - it calls supabase.auth.getUser() first

-- 10. Possible fix: in onboarding/page.tsx, check if profile.company_id exists
-- If it does, redirect to dashboard immediately