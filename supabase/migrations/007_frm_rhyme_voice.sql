-- Add the 150th public voice to the existing world-voice directory.
insert into public.world_voices
  (handle, display_name, category, role, avatar, bio)
values
  ('rhyme', 'Rhyme', 'language', 'returning_pattern', '∿', 'Makes the next line answer the last one.')
on conflict (handle) do update set
  display_name = excluded.display_name,
  category = excluded.category,
  role = excluded.role,
  avatar = excluded.avatar,
  bio = excluded.bio,
  active = true,
  updated_at = timezone('utc', now());
