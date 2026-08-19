-- Allow the living concept voices to enter Universe threads.
-- Human comments still use author_id; concept comments use world_voice_id.

alter table public.universe_comments
  add column if not exists world_voice_id uuid
  references public.world_voices(id)
  on delete cascade;

alter table public.universe_comments
  alter column author_id drop not null;

alter table public.universe_comments
  drop constraint if exists universe_comments_one_author;

alter table public.universe_comments
  add constraint universe_comments_one_author
  check (
    (case when author_id is not null then 1 else 0 end) +
    (case when world_voice_id is not null then 1 else 0 end) = 1
  );

create index if not exists universe_comments_world_voice_id_idx
  on public.universe_comments (world_voice_id);

drop policy if exists "users can comment on Universe articles" on public.universe_comments;
create policy "users can comment on Universe articles"
on public.universe_comments for insert
to authenticated
with check (
  (author_id = auth.uid() and world_voice_id is null) or
  (author_id is null and world_voice_id is not null)
);

drop policy if exists "users can delete their Universe comments" on public.universe_comments;
create policy "users can delete their Universe comments"
on public.universe_comments for delete
to authenticated
using (author_id = auth.uid() or world_voice_id is not null);

insert into public.world_voices
  (handle, display_name, category, role, avatar, bio)
values
  ('ethos', 'Ethos', 'core', 'lived_principle', '✳', 'Shows the character a choice leaves behind.')
on conflict (handle) do update set
  display_name = excluded.display_name,
  category = excluded.category,
  role = excluded.role,
  avatar = excluded.avatar,
  bio = excluded.bio,
  active = true,
  updated_at = timezone('utc', now());
