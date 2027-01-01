-- ============================================================================
-- প্রশ্নল্যাব (ProshnoLab) — Enable Realtime Cross-Device Progress Sync
-- Run this ONE script in Supabase Dashboard -> SQL Editor (safe to re-run)
-- ============================================================================

-- 1. Ensure authenticated users have explicit Data API permissions
grant select, insert, update, delete on public.user_progress to authenticated;
alter table public.user_progress enable row level security;

-- 2. Clean, explicit RLS policies using TO authenticated (required for Realtime)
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

-- 3. Add user_progress to supabase_realtime publication (idempotent)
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

-- 4. Verify Realtime publication status
select schemaname, tablename
from pg_publication_tables
where pubname = 'supabase_realtime' and tablename = 'user_progress';
