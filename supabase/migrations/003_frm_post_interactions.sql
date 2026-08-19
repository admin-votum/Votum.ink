-- Core forum interactions for native posts.

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (post_id, user_id)
);

create table if not exists public.post_reposts (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (post_id, user_id)
);

create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default timezone('utc', now()),
  constraint post_comments_body_length check (char_length(body) between 1 and 1000)
);

create index if not exists post_comments_post_created_at_idx
  on public.post_comments (post_id, created_at desc);

alter table public.post_likes enable row level security;
alter table public.post_reposts enable row level security;
alter table public.post_comments enable row level security;

drop policy if exists "authenticated users can read frm post likes" on public.post_likes;
create policy "authenticated users can read frm post likes"
on public.post_likes for select
to authenticated
using (true);

drop policy if exists "users can like posts" on public.post_likes;
create policy "users can like posts"
on public.post_likes for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "users can remove their post likes" on public.post_likes;
create policy "users can remove their post likes"
on public.post_likes for delete
to authenticated
using (user_id = auth.uid());

drop policy if exists "authenticated users can read frm post reposts" on public.post_reposts;
create policy "authenticated users can read frm post reposts"
on public.post_reposts for select
to authenticated
using (true);

drop policy if exists "users can repost posts" on public.post_reposts;
create policy "users can repost posts"
on public.post_reposts for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "users can remove their post reposts" on public.post_reposts;
create policy "users can remove their post reposts"
on public.post_reposts for delete
to authenticated
using (user_id = auth.uid());

drop policy if exists "authenticated users can read frm post comments" on public.post_comments;
create policy "authenticated users can read frm post comments"
on public.post_comments for select
to authenticated
using (true);

drop policy if exists "users can comment on posts" on public.post_comments;
create policy "users can comment on posts"
on public.post_comments for insert
to authenticated
with check (author_id = auth.uid());

drop policy if exists "users can delete their post comments" on public.post_comments;
create policy "users can delete their post comments"
on public.post_comments for delete
to authenticated
using (author_id = auth.uid());
