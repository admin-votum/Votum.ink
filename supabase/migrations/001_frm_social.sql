-- frm/forum social layer
-- This schema intentionally has no Bluesky/AT Protocol identifiers.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text not null unique,
  display_name text not null default '',
  bio text not null default '',
  avatar_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint profiles_handle_format check (handle ~ '^[a-z0-9_]{3,32}$')
);

create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (follower_id, following_id),
  constraint follows_not_self check (follower_id <> following_id)
);

create index if not exists follows_following_id_idx
  on public.follows (following_id);

create table if not exists public.bookmarks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  article_url text not null,
  title text not null default '',
  source text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, article_url)
);

create table if not exists public.preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'system',
  language text not null default 'en',
  updated_at timestamptz not null default timezone('utc', now())
);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists preferences_set_updated_at on public.preferences;
create trigger preferences_set_updated_at
before update on public.preferences
for each row execute function public.set_updated_at();

create or replace function public.create_frm_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_handle text;
begin
  requested_handle = lower(coalesce(new.raw_user_meta_data ->> 'handle', ''));
  if requested_handle = '' then
    requested_handle = 'forum_' || left(replace(new.id::text, '-', ''), 12);
  end if;

  insert into public.profiles (id, handle, display_name)
  values (
    new.id,
    requested_handle,
    coalesce(new.raw_user_meta_data ->> 'display_name', '')
  );

  insert into public.preferences (user_id)
  values (new.id);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.create_frm_profile();

alter table public.profiles enable row level security;
alter table public.follows enable row level security;
alter table public.bookmarks enable row level security;
alter table public.preferences enable row level security;

drop policy if exists "authenticated users can read frm profiles" on public.profiles;
create policy "authenticated users can read frm profiles"
on public.profiles for select
to authenticated
using (true);

drop policy if exists "users can update their own frm profile" on public.profiles;
create policy "users can update their own frm profile"
on public.profiles for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists "users can read their own follows" on public.follows;
create policy "users can read their own follows"
on public.follows for select
to authenticated
using (follower_id = auth.uid());

drop policy if exists "users can follow frm profiles" on public.follows;
create policy "users can follow frm profiles"
on public.follows for insert
to authenticated
with check (follower_id = auth.uid());

drop policy if exists "users can unfollow from their own follows" on public.follows;
create policy "users can unfollow from their own follows"
on public.follows for delete
to authenticated
using (follower_id = auth.uid());

drop policy if exists "users can manage their own bookmarks" on public.bookmarks;
create policy "users can manage their own bookmarks"
on public.bookmarks for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "users can manage their own preferences" on public.preferences;
create policy "users can manage their own preferences"
on public.preferences for all
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());
