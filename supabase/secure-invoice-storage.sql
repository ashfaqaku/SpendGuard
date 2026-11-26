-- ============================================================
-- SpendGuard — Secure Invoice Storage (Phase 1)
-- ============================================================
-- PURPOSE:
--   Create the private `invoices` storage bucket and restrict
--   access so each authenticated user can only read/write files
--   under their own company's folder.
--
-- SAFETY:
--   - Do NOT execute this file without separate approval.
--   - This file makes NO changes to existing tables, RLS policies,
--     users, companies, subscriptions, or invoice records.
--   - The bucket is PRIVATE (not public). No public read access.
--   - Storage policies validate company_id via get_my_company_id().
--   - This file is safely re-runnable: bucket privacy is enforced
--     with UPDATE, and policies are dropped and recreated with
--     DROP POLICY IF EXISTS before CREATE POLICY.
--
-- ============================================================

-- 1. Create the invoices bucket as private (public = false)
--    Idempotent: ON CONFLICT DO NOTHING skips if bucket already exists.
insert into storage.buckets (id, name, public)
values ('invoices', 'invoices', false)
on conflict (id) do nothing;

-- Enforce private bucket even if it was previously created as public.
-- Only the `public` column is touched; no other bucket settings change.
update storage.buckets
set public = false
where id = 'invoices';

-- 2. Storage RLS policies for the invoices bucket
--    These restrict access to the authenticated user's own company.
--    Each policy uses DROP POLICY IF EXISTS followed by CREATE POLICY,
--    making the script safely re-runnable and ensuring the final
--    policy definitions exactly match the intended secure definitions.

-- 2a. Users can upload files to their own company folder
drop policy if exists "invoices_bucket_insert_own_company" on storage.objects;

create policy "invoices_bucket_insert_own_company"
on storage.objects
for insert
with check (
  bucket_id = 'invoices'
  and auth.uid() is not null
  and (storage.foldername(name))[1] = public.get_my_company_id()::text
);

-- 2b. Users can read files from their own company folder
drop policy if exists "invoices_bucket_select_own_company" on storage.objects;

create policy "invoices_bucket_select_own_company"
on storage.objects
for select
using (
  bucket_id = 'invoices'
  and auth.uid() is not null
  and (storage.foldername(name))[1] = public.get_my_company_id()::text
);

-- 2c. Users can update (replace) files in their own company folder
drop policy if exists "invoices_bucket_update_own_company" on storage.objects;

create policy "invoices_bucket_update_own_company"
on storage.objects
for update
using (
  bucket_id = 'invoices'
  and auth.uid() is not null
  and (storage.foldername(name))[1] = public.get_my_company_id()::text
)
with check (
  bucket_id = 'invoices'
  and auth.uid() is not null
  and (storage.foldername(name))[1] = public.get_my_company_id()::text
);

-- 2d. Users can delete files from their own company folder
drop policy if exists "invoices_bucket_delete_own_company" on storage.objects;

create policy "invoices_bucket_delete_own_company"
on storage.objects
for delete
using (
  bucket_id = 'invoices'
  and auth.uid() is not null
  and (storage.foldername(name))[1] = public.get_my_company_id()::text
);

-- ============================================================
-- NOTES:
-- - `get_my_company_id()` is a SECURITY DEFINER function already
--   defined in supabase/migration-align-to-code.sql. It reads the
--   company_id from public.profiles where id = auth.uid().
-- - If `get_my_company_id()` does not exist on your live database,
--   create it first using the definition in migration-align-to-code.sql.
-- - Storage policies use `storage.foldername(name)` to extract the
--   first path segment (the company_id folder) from the object name.
-- - Files are stored at: {company_id}/{random_filename}.{ext}
-- ============================================================
