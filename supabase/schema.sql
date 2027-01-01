-- ============================================================================
-- প্রশ্নল্যাব (ProshnoLab) — Supabase Database Schema & RLS Policies
-- Run this SQL in your Supabase Project → SQL Editor
-- ============================================================================

-- 1. User Profiles (linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default 'নতুন পরীক্ষার্থী',
  email text,
  phone text,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'moderator', 'admin')),
  status text not null default 'active' check (status in ('active', 'blocked', 'invited')),
  provider text not null default 'phone',
  questions_read integer not null default 0,
  questions_attempted integer not null default 0,
  accuracy_pct integer not null default 0,
  exams_taken integer not null default 0,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 2. Personalised Progress Sync (one JSONB document per user)
create table if not exists public.user_progress (
  user_id uuid primary key references auth.users (id) on delete cascade,
  answers jsonb not null default '{}'::jsonb,
  read_ids jsonb not null default '[]'::jsonb,
  bookmarks jsonb not null default '[]'::jsonb,
  notes jsonb not null default '{}'::jsonb,
  feedback jsonb not null default '[]'::jsonb,
  exam_history jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. Admin Invitations (invite by email or Bangladesh phone number)
create table if not exists public.user_invitations (
  id uuid primary key default gen_random_uuid(),
  full_name text not null default 'আমন্ত্রিত পরীক্ষার্থী',
  contact text not null unique,
  contact_type text not null check (contact_type in ('email', 'phone')),
  role text not null default 'user' check (role in ('user', 'moderator', 'admin')),
  invited_by uuid references auth.users (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked')),
  created_at timestamptz not null default now()
);

-- 4. Helper: Check if current user is an admin
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;

-- 5. Trigger: Auto-create profile & progress row on new signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  inv record;
  default_role text := 'user';
begin
  -- Check if user was pre-invited by admin
  select * into inv from public.user_invitations
  where (contact = new.email or contact = new.phone) and status = 'pending'
  limit 1;

  if found then
    default_role := inv.role;
    update public.user_invitations set status = 'accepted' where id = inv.id;
  end if;

  insert into public.profiles (id, full_name, email, phone, avatar_url, role, provider)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'full_name',
      new.raw_user_meta_data->>'name',
      inv.full_name,
      'নতুন পরীক্ষার্থী'
    ),
    new.email,
    new.phone,
    new.raw_user_meta_data->>'avatar_url',
    default_role,
    coalesce(new.raw_app_meta_data->>'provider', 'phone')
  )
  on conflict (id) do nothing;

  insert into public.user_progress (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 6. Data API Grants & Row Level Security (RLS)
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.user_progress to authenticated;
grant select, insert, update, delete on public.user_invitations to authenticated;

alter table public.profiles enable row level security;
alter table public.user_progress enable row level security;
alter table public.user_invitations enable row level security;

-- Profiles policies
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());

create policy "Users can update own non-role profile fields"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id and role = (select role from public.profiles where id = auth.uid()));

create policy "Admins can manage all profiles"
  on public.profiles for all
  using (public.is_admin())
  with check (public.is_admin());

-- User progress policies
grant select, insert, update, delete on public.user_progress to authenticated;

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

-- Enable Realtime broadcasts for cross-device live progress sync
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

-- Invitations policies (admins only)
create policy "Admins can manage invitations"
  on public.user_invitations for all
  using (public.is_admin())
  with check (public.is_admin());

-- Note: To promote your first admin user after signing in once, run:
-- update public.profiles set role = 'admin' where email = 'your-email@gmail.com';
