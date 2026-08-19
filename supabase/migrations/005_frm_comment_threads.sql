-- Add parent-child relationships to native post and Universe comments.
-- Existing comments remain root-level comments because parent_id is nullable.

alter table public.post_comments
  add column if not exists parent_id uuid
  references public.post_comments(id)
  on delete cascade;

alter table public.universe_comments
  add column if not exists parent_id uuid
  references public.universe_comments(id)
  on delete cascade;

create index if not exists post_comments_parent_id_idx
  on public.post_comments (parent_id);

create index if not exists universe_comments_parent_id_idx
  on public.universe_comments (parent_id);
