-- ============================================================
-- Add missing trigger: auto-create profile on signup
-- Run this in Supabase SQL Editor
-- ============================================================

-- 1. Create the trigger function
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;  -- Safe if profile already exists
  return new;
end $$;

-- 2. Create the trigger on auth.users
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Verify
select 'Trigger created:' as check_type, tgname as trigger_name, tgfoid::regproc as function_name
from pg_trigger
where tgname = 'on_auth_user_created';

select 'Trigger function:' as check_type, proname, prosrc
from pg_proc
where proname = 'handle_new_user';

-- 4. OPTIONAL: Backfill profiles for existing users who don't have one
-- Run this if there are users in auth.users without profiles
insert into public.profiles (id, email, full_name, avatar_url)
select
  u.id,
  u.email,
  u.raw_user_meta_data->>'full_name',
  u.raw_user_meta_data->>'avatar_url'
from auth.users u
left join public.profiles p on p.id = u.id
where p.id is null;

-- 5. Verify profiles exist for recent users
select 'Recent users with profiles:' as check_type,
  u.id, u.email, u.created_at, p.id as profile_id, p.company_id
from auth.users u
left join public.profiles p on p.id = u.id
order by u.created_at desc
limit 10;