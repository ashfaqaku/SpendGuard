-- ============================================================
-- SpendGuard — Grant table-level permissions for authenticated role
-- Run this ONCE in Supabase → SQL Editor. Safe to re-run.
--
-- Problem: RLS policies exist on tables but no GRANT statements
-- were added for the `authenticated` role. Without table-level
-- INSERT/SELECT/UPDATE/DELETE permissions, the "Failed to add
-- subscription" error occurs when creating subscriptions from
-- invoice extraction.
-- ============================================================

-- Subscriptions table permissions
grant insert, select, update, delete on public.subscriptions to authenticated;

-- Invoice uploads table permissions
grant insert, select, update on public.invoice_uploads to authenticated;

-- Invoices table permissions
grant insert, select, update on public.invoices to authenticated;

-- Renewal alerts table permissions
grant insert, select on public.renewal_alerts to authenticated;

-- Team members table permissions
grant insert, select, update, delete on public.team_members to authenticated;

-- Companies table permissions
grant select, update on public.companies to authenticated;

-- Profiles table permissions
grant insert, select, update on public.profiles to authenticated;

-- Invitations table permissions
grant insert, select, update, delete on public.invitations to authenticated;

-- ============================================================
-- Self-check: verify grants were applied
-- ============================================================
select
  table_name,
  string_agg(privilege_type, ', ' order by privilege_type) as privileges
from information_schema.table_privileges
where table_schema = 'public'
  and grantee = 'authenticated'
group by table_name
order by table_name;
