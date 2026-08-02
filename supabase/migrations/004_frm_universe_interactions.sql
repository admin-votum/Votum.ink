-- Social interactions for Universe articles.
-- The article URL is the stable identity because RSS items do not live in
-- forum.posts and should continue to be fetched/cached independently.

create table if not exists public.universe_likes (
  article_url text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (article_url, user_id)
);

create table if not exists public.universe_comments (
  id uuid primary key default gen_random_uuid(),
  article_url text not null,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default timezone('utc', now()),
  constraint universe_comments_body_length check (char_length(body) between 1 and 1000)
);

create index if not exists universe_comments_article_created_at_idx
  on public.universe_comments (article_url, created_at desc);

alter table public.universe_likes enable row level security;
alter table public.universe_comments enable row level security;

drop policy if exists "authenticated users can read Universe likes" on public.universe_likes;
create policy "authenticated users can read Universe likes"
on public.universe_likes for select
to authenticated
using (true);

drop policy if exists "users can like Universe articles" on public.universe_likes;
create policy "users can like Universe articles"
on public.universe_likes for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "users can remove their Universe likes" on public.universe_likes;
create policy "users can remove their Universe likes"
on public.universe_likes for delete
to authenticated
using (user_id = auth.uid());

drop policy if exists "authenticated users can read Universe comments" on public.universe_comments;
create policy "authenticated users can read Universe comments"
on public.universe_comments for select
to authenticated
using (true);

drop policy if exists "users can comment on Universe articles" on public.universe_comments;
create policy "users can comment on Universe articles"
on public.universe_comments for insert
to authenticated
with check (author_id = auth.uid());

drop policy if exists "users can delete their Universe comments" on public.universe_comments;
create policy "users can delete their Universe comments"
on public.universe_comments for delete
to authenticated
using (author_id = auth.uid());

alter table public.profiles add column if not exists cover_url text;
