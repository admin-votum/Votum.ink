-- Minimal frm-native posts for the Following tab.

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default timezone('utc', now()),
  constraint posts_body_length check (char_length(body) between 1 and 3000)
);

create index if not exists posts_author_created_at_idx
  on public.posts (author_id, created_at desc);

alter table public.posts enable row level security;

drop policy if exists "authenticated users can read frm posts" on public.posts;
create policy "authenticated users can read frm posts"
on public.posts for select
to authenticated
using (true);

drop policy if exists "users can create their own frm posts" on public.posts;
create policy "users can create their own frm posts"
on public.posts for insert
to authenticated
with check (author_id = auth.uid());

drop policy if exists "users can delete their own frm posts" on public.posts;
create policy "users can delete their own frm posts"
on public.posts for delete
to authenticated
using (author_id = auth.uid());
