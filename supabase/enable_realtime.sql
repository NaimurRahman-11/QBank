-- ============================================================================
-- প্রশ্নল্যাব (ProshnoLab) — Fix Data API Permissions & Enable Realtime Sync
-- Run this ONE script in Supabase Dashboard -> SQL Editor (safe to re-run)
-- ============================================================================

-- 1. Grant Data API privileges to signed-in users ONLY (never anon!)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.user_progress to authenticated;
grant select, insert, update, delete on public.user_invitations to authenticated;

alter table public.profiles enable row level security;
alter table public.user_progress enable row level security;
alter table public.user_invitations enable row level security;

-- 2. Harden is_admin() with explicit search_path
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and status = 'active'
  );
$$;

-- 3. Profiles RLS (safe TO authenticated)
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Users can update own non-role profile fields" on public.profiles;
drop policy if exists "Admins can manage all profiles" on public.profiles;

create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id or public.is_admin());

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (((select auth.uid()) = id and role = 'user') or public.is_admin());

create policy "Users can update own non-role profile fields"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and role = (select role from public.profiles where id = (select auth.uid()))
  );

create policy "Admins can manage all profiles"
  on public.profiles for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 4. User Progress RLS (explicit TO authenticated — required for Realtime!)
drop policy if exists "Users can read/write own progress" on public.user_progress;
drop policy if exists "Users can select own progress" on public.user_progress;
drop policy if exists "Users can insert own progress" on public.user_progress;
drop policy if exists "Users can update own progress" on public.user_progress;
drop policy if exists "Users can delete own progress" on public.user_progress;

create policy "Users can select own progress"
  on public.user_progress for select
  to authenticated
  using ((select auth.uid()) = user_id or public.is_admin());

create policy "Users can insert own progress"
  on public.user_progress for insert
  to authenticated
  with check ((select auth.uid()) = user_id or public.is_admin());

create policy "Users can update own progress"
  on public.user_progress for update
  to authenticated
  using ((select auth.uid()) = user_id or public.is_admin())
  with check ((select auth.uid()) = user_id or public.is_admin());

create policy "Users can delete own progress"
  on public.user_progress for delete
  to authenticated
  using ((select auth.uid()) = user_id or public.is_admin());

-- 5. Invitations RLS (admins only)
drop policy if exists "Admins can manage invitations" on public.user_invitations;
create policy "Admins can manage invitations"
  on public.user_invitations for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 6. Enable Realtime broadcasts for cross-device live progress sync
alter table public.user_progress replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'user_progress'
  ) then
    alter publication supabase_realtime add table public.user_progress;
  end if;
end $$;

-- 7. Verify: should show public | user_progress
select schemaname, tablename
from pg_publication_tables
where pubname = 'supabase_realtime' and tablename = 'user_progress';
