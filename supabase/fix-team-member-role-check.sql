-- ============================================================
-- SpendGuard — widen team_members.role CHECK to owner/admin/member/viewer
-- Run this ONCE in Supabase → SQL Editor. Safe to re-run.
--
-- Problem: docs and the app reference `owner` and `viewer` roles, but the
-- `team_members.role` CHECK constraint only allows `admin` / `member`.
-- Trying to insert/update a member as `owner` or `viewer` fails with a
-- check-violation error.
--
-- Fix: widen the CHECK constraint on `team_members.role` (and the same
-- constraint on `invitations.role` for consistency) so all four roles are
-- valid at the database level. The RLS policies already reference `owner`
-- and `admin`, so they work once the CHECK permits them — no policy change
-- is required.
-- ============================================================

-- team_members.role: allow owner, admin, member, viewer
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'team_members_role_check'
      AND conrelid = 'public.team_members'::regclass
  ) THEN
    ALTER TABLE public.team_members
      DROP CONSTRAINT team_members_role_check;
  END IF;

  ALTER TABLE public.team_members
    ADD CONSTRAINT team_members_role_check
    CHECK (role IN ('owner', 'admin', 'member', 'viewer'));
END $$;

-- invitations.role: allow owner, admin, member, viewer (consistency)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'invitations_role_check'
      AND conrelid = 'public.invitations'::regclass
  ) THEN
    ALTER TABLE public.invitations
      DROP CONSTRAINT invitations_role_check;
  END IF;

  ALTER TABLE public.invitations
    ADD CONSTRAINT invitations_role_check
    CHECK (role IN ('owner', 'admin', 'member', 'viewer'));
END $$;

-- Verification
SELECT conname, pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid IN ('public.team_members'::regclass, 'public.invitations'::regclass)
  AND conname LIKE '%role%';
