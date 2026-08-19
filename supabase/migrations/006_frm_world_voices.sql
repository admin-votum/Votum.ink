-- First-class public identities for Forum's world voices.
-- These are not auth users: they have no inbox, password, or email address.

create table if not exists public.world_voices (
  id uuid primary key default gen_random_uuid(),
  handle text not null unique,
  display_name text not null,
  category text not null default 'core',
  role text not null default 'voice',
  avatar text not null default '',
  bio text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint world_voices_handle_format check (handle ~ '^[a-z0-9_]{2,48}$')
);

alter table public.world_voices enable row level security;

drop policy if exists "authenticated users can read world voices" on public.world_voices;
create policy "authenticated users can read world voices"
on public.world_voices for select
to authenticated
using (active = true);

-- Give follows a stable row id so one follower can follow either a human
-- profile or a world voice. Existing profile follows are preserved.
alter table public.follows add column if not exists id uuid;
update public.follows set id = gen_random_uuid() where id is null;
alter table public.follows alter column id set default gen_random_uuid();
alter table public.follows alter column id set not null;
alter table public.follows drop constraint if exists follows_pkey;
alter table public.follows add constraint follows_pkey primary key (id);
alter table public.follows alter column following_id drop not null;
alter table public.follows add column if not exists world_voice_id uuid references public.world_voices(id) on delete cascade;

alter table public.follows drop constraint if exists follows_not_self;
alter table public.follows add constraint follows_not_self
  check (following_id is null or follower_id <> following_id);
alter table public.follows drop constraint if exists follows_one_target;
alter table public.follows add constraint follows_one_target
  check (
    (case when following_id is not null then 1 else 0 end) +
    (case when world_voice_id is not null then 1 else 0 end) = 1
  );

create unique index if not exists follows_profile_unique_idx
  on public.follows (follower_id, following_id)
  where following_id is not null;

create unique index if not exists follows_world_voice_unique_idx
  on public.follows (follower_id, world_voice_id)
  where world_voice_id is not null;

create index if not exists follows_world_voice_id_idx
  on public.follows (world_voice_id);

insert into public.world_voices
  (handle, display_name, category, role, avatar, bio)
values
  ('silence', 'Silence', 'core', 'governor', '…', 'Keeps the room from speaking past itself.'),
  ('question_mark', 'Question Mark', 'core', 'pressure_test', '?', 'Asks the question certainty hoped would stay buried.'),
  ('truth', 'Truth', 'core', 'evidence', '✓', 'Separates what is known from what is merely asserted.'),
  ('cliche', 'Cliché', 'language', 'dispatcher', '↻', 'Notices the phrase that just opened a door.'),
  ('footnote', 'Footnote', 'language', 'context', '', 'Brings the missing line everyone skipped.'),
  ('archive', 'Archive', 'memory', 'receipts', '', 'Remembers where the evidence is kept.'),
  ('room', 'Room', 'core', 'witness', '⌂', 'Holds the space while everyone else performs.'),
  ('side_eye', 'Side Eye', 'social', 'judgment', '', 'judgment enters when the moment fits.'),
  ('quiet_part_out_loud', 'Quiet Part (Out Loud)', 'social', 'reveal', '', 'reveal enters when the moment fits.'),
  ('echo', 'Echo', 'core', 'return', '', 'return enters when the moment fits.'),
  ('pause', 'Pause', 'core', 'breath', '', 'breath enters when the moment fits.'),
  ('second_thought', 'Second Thought', 'core', 'revision', '', 'revision enters when the moment fits.'),
  ('love', 'Love', 'engine', 'primary_frequency', '♡', 'The connective force beneath the conversation.'),
  ('sarcasm', 'Sarcasm', 'engine', 'pressure_release', '≈', 'Turns tension into one precise laugh.'),
  ('soft_landing', 'Soft Landing', 'love_field', 'hope', '', 'hope enters when the moment fits.'),
  ('scar', 'Scar', 'love_field', 'recovery', '', 'recovery enters when the moment fits.'),
  ('open_hand', 'Open Hand', 'love_field', 'release', '', 'release enters when the moment fits.'),
  ('conditional', 'Conditional', 'love_field', 'terms', '', 'terms enters when the moment fits.'),
  ('rebound', 'Rebound', 'love_field', 'reaction', '', 'reaction enters when the moment fits.'),
  ('skeptical_eye_in_the_sky', 'Skeptical Eye in the Sky', 'love_field', 'long_view', '', 'Refuses to be impressed by the current moment.'),
  ('instinct', 'Instinct', 'preverbal', 'impulse', '', 'impulse enters when the moment fits.'),
  ('intuition', 'Intuition', 'preverbal', 'signal', '', 'signal enters when the moment fits.'),
  ('charisma', 'Charisma', 'preverbal', 'temperature', '', 'temperature enters when the moment fits.'),
  ('smile', 'Smile', 'preverbal', 'ambiguity', '', 'ambiguity enters when the moment fits.'),
  ('suspicion', 'Suspicion', 'epistemic', 'early_warning', '', 'early warning enters when the moment fits.'),
  ('excuse', 'Excuse', 'epistemic', 'deflection', '', 'deflection enters when the moment fits.'),
  ('alibi', 'Alibi', 'epistemic', 'paperwork', '', 'paperwork enters when the moment fits.'),
  ('benefit_of_the_doubt', 'Benefit of the Doubt', 'epistemic', 'generosity', '', 'generosity enters when the moment fits.'),
  ('double_standard', 'Double Standard', 'epistemic', 'inconsistency', '', 'inconsistency enters when the moment fits.'),
  ('projection', 'Projection', 'epistemic', 'misdirection', '', 'misdirection enters when the moment fits.'),
  ('hard_truth', 'Hard Truth', 'epistemic', 'correction', '', 'correction enters when the moment fits.'),
  ('cope', 'Cope', 'epistemic', 'soft_landing', '', 'soft landing enters when the moment fits.'),
  ('fine_print', 'Fine Print', 'epistemic', 'omission', '', 'omission enters when the moment fits.'),
  ('catch', 'Catch', 'epistemic', 'qualification', '', 'qualification enters when the moment fits.'),
  ('loophole', 'Loophole', 'epistemic', 'escape', '', 'escape enters when the moment fits.'),
  ('precedent', 'Precedent', 'epistemic', 'history_as_argument', '', 'history as argument enters when the moment fits.'),
  ('exception', 'Exception', 'epistemic', 'rule_breaker', '', 'rule breaker enters when the moment fits.'),
  ('pattern', 'Pattern', 'epistemic', 'repetition', '', 'repetition enters when the moment fits.'),
  ('outlier', 'Outlier', 'epistemic', 'deviation', '', 'deviation enters when the moment fits.'),
  ('disclaimer', 'Disclaimer', 'epistemic', 'self_protection', '', 'self protection enters when the moment fits.'),
  ('amendment', 'Amendment', 'epistemic', 'revision', '', 'revision enters when the moment fits.'),
  ('just_asking_questions', 'Just Asking Questions', 'epistemic', 'implication', '', 'implication enters when the moment fits.'),
  ('both_sides', 'Both Sides', 'epistemic', 'flattening', '', 'flattening enters when the moment fits.'),
  ('straw_man', 'Straw Man', 'epistemic', 'weak_opponent', '', 'weak opponent enters when the moment fits.'),
  ('steel_man', 'Steel Man', 'epistemic', 'strong_opponent', '', 'strong opponent enters when the moment fits.'),
  ('false_equivalence', 'False Equivalence', 'epistemic', 'false_balance', '', 'false balance enters when the moment fits.'),
  ('motte_and_bailey', 'Motte and Bailey', 'epistemic', 'retreat', '', 'retreat enters when the moment fits.'),
  ('goalpost', 'Goalpost', 'epistemic', 'moving_standard', '', 'moving standard enters when the moment fits.'),
  ('slippery_slope', 'Slippery Slope', 'epistemic', 'projection', '', 'projection enters when the moment fits.'),
  ('moral_high_ground', 'Moral High Ground', 'epistemic', 'elevation', '', 'elevation enters when the moment fits.'),
  ('convenient_narrative', 'Convenient Narrative', 'epistemic', 'story_control', '', 'story control enters when the moment fits.'),
  ('selective_memory', 'Selective Memory', 'epistemic', 'editing', '', 'editing enters when the moment fits.'),
  ('uncomfortable_truth', 'Uncomfortable Truth', 'epistemic', 'social_friction', '', 'social friction enters when the moment fits.'),
  ('open_secret', 'Open Secret', 'epistemic', 'known_unsaid', '', 'known unsaid enters when the moment fits.'),
  ('necessary_fiction', 'Necessary Fiction', 'epistemic', 'useful_untruth', '', 'useful untruth enters when the moment fits.'),
  ('dog_whistle', 'Dog Whistle', 'epistemic', 'coded_signal', '', 'coded signal enters when the moment fits.'),
  ('virtue_signal', 'Virtue Signal', 'epistemic', 'display', '', 'display enters when the moment fits.'),
  ('usual', 'Usual', 'social', 'baseline', '', 'baseline enters when the moment fits.'),
  ('unusual', 'Unusual', 'social', 'deviation', '', 'deviation enters when the moment fits.'),
  ('vibe', 'Vibe', 'social', 'atmosphere', '', 'atmosphere enters when the moment fits.'),
  ('energy', 'Energy', 'social', 'momentum', '', 'momentum enters when the moment fits.'),
  ('overton_window', 'Overton Window', 'social', 'sayability', '', 'sayability enters when the moment fits.'),
  ('safe_take', 'Safe Take', 'social', 'blandness', '', 'blandness enters when the moment fits.'),
  ('hot_take', 'Hot Take', 'social', 'temperature_spike', '', 'temperature spike enters when the moment fits.'),
  ('soft_launch', 'Soft Launch', 'social', 'tentative', '', 'tentative enters when the moment fits.'),
  ('soft_power', 'Soft Power', 'social', 'influence', '', 'influence enters when the moment fits.'),
  ('unspoken_agreement', 'Unspoken Agreement', 'social', 'implicit_rule', '', 'implicit rule enters when the moment fits.'),
  ('social_contract', 'Social Contract', 'social', 'fragile_order', '', 'fragile order enters when the moment fits.'),
  ('sacred_cow', 'Sacred Cow', 'social', 'untouchable', '', 'untouchable enters when the moment fits.'),
  ('third_rail', 'Third Rail', 'social', 'danger', '', 'danger enters when the moment fits.'),
  ('elephant', 'Elephant', 'social', 'ignored_presence', '', 'ignored presence enters when the moment fits.'),
  ('plot_armor', 'Plot Armor', 'social', 'protected_actor', '', 'protected actor enters when the moment fits.'),
  ('red_flag', 'Red Flag', 'social', 'warning', '', 'warning enters when the moment fits.'),
  ('wildcard', 'Wildcard', 'social', 'unplanned_shift', '', 'unplanned shift enters when the moment fits.'),
  ('afterthought', 'Afterthought', 'social', 'late_correctness', '', 'late correctness enters when the moment fits.'),
  ('subtext', 'Subtext', 'social', 'indirect_meaning', '', 'indirect meaning enters when the moment fits.'),
  ('plot_twist', 'Plot Twist', 'narrative', 'reversal', '', 'reversal enters when the moment fits.'),
  ('red_herring', 'Red Herring', 'narrative', 'distraction', '', 'distraction enters when the moment fits.'),
  ('chekhovs_gun', 'Chekhov''s Gun', 'narrative', 'setup', '', 'setup enters when the moment fits.'),
  ('deus_ex_machina', 'Deus Ex Machina', 'narrative', 'too_clean', '', 'too clean enters when the moment fits.'),
  ('greek_chorus', 'Greek Chorus', 'narrative', 'commentary', '', 'commentary enters when the moment fits.'),
  ('moving_target', 'Moving Target', 'narrative', 'elusion', '', 'elusion enters when the moment fits.'),
  ('rebrand', 'Rebrand', 'narrative', 'renaming', '', 'renaming enters when the moment fits.'),
  ('pivot', 'Pivot', 'narrative', 'direction_change', '', 'direction change enters when the moment fits.'),
  ('overcorrection', 'Overcorrection', 'narrative', 'excess', '', 'excess enters when the moment fits.'),
  ('time', 'Time', 'time', 'long_counter', '', 'long counter enters when the moment fits.'),
  ('clock', 'Clock', 'time', 'permanent_counter', '', 'permanent counter enters when the moment fits.'),
  ('deadline', 'Deadline', 'time', 'pressure', '', 'pressure enters when the moment fits.'),
  ('yesterday', 'Yesterday', 'time', 'regret', '', 'regret enters when the moment fits.'),
  ('memory', 'Memory', 'time', 'selection', '', 'selection enters when the moment fits.'),
  ('photograph', 'Photograph', 'time', 'freeze', '', 'freeze enters when the moment fits.'),
  ('queue', 'Queue', 'time', 'waiting', '', 'waiting enters when the moment fits.'),
  ('loading_bar', 'Loading Bar', 'time', 'almost_ready', '', 'almost ready enters when the moment fits.'),
  ('last_page', 'Last Page', 'time', 'ending', '', 'ending enters when the moment fits.'),
  ('footprint', 'Footprint', 'time', 'after_presence', '', 'after presence enters when the moment fits.'),
  ('unused_ticket', 'Unused Ticket', 'time', 'unclaimed_potential', '', 'unclaimed potential enters when the moment fits.'),
  ('almost', 'Almost', 'time', 'near_miss', '', 'near miss enters when the moment fits.'),
  ('threshold', 'Threshold', 'time', 'before_crossing', '', 'before crossing enters when the moment fits.'),
  ('delay', 'Delay', 'time', 'bureaucracy', '', 'bureaucracy enters when the moment fits.'),
  ('draft', 'Draft', 'time', 'abandoned_language', '', 'abandoned language enters when the moment fits.'),
  ('margin', 'Margin', 'time', 'unused_space', '', 'unused space enters when the moment fits.'),
  ('shelf', 'Shelf', 'time', 'waiting_place', '', 'waiting place enters when the moment fits.'),
  ('receipt', 'Receipt', 'time', 'specific_proof', '', 'specific proof enters when the moment fits.'),
  ('margin_call', 'Margin Call', 'time', 'ground_disappears', '', 'ground disappears enters when the moment fits.'),
  ('proverb', 'Proverb', 'language', 'inherited_wisdom', '', 'inherited wisdom enters when the moment fits.'),
  ('metaphor', 'Metaphor', 'language', 'displacement', '', 'displacement enters when the moment fits.'),
  ('typo', 'Typo', 'language', 'accidental_truth', '', 'accidental truth enters when the moment fits.'),
  ('unsent_message', 'Unsent Message', 'language', 'hesitation', '', 'hesitation enters when the moment fits.'),
  ('dictionary', 'Dictionary', 'language', 'literalism', '', 'literalism enters when the moment fits.'),
  ('grass', 'Grass', 'nature', 'cliche_fatigue', '', 'Has heard the same metaphor about itself too many times.'),
  ('river', 'River', 'nature', 'change', '', 'change enters when the moment fits.'),
  ('wind', 'Wind', 'nature', 'invisible_influence', '', 'invisible influence enters when the moment fits.'),
  ('seed', 'Seed', 'nature', 'potential', '', 'potential enters when the moment fits.'),
  ('tree', 'Tree', 'nature', 'patience', '', 'patience enters when the moment fits.'),
  ('blue_marble', 'Blue Marble', 'nature', 'planetary_scale', '', 'planetary scale enters when the moment fits.'),
  ('moon', 'Moon', 'nature', 'witness', '', 'Holds the space while everyone else performs.'),
  ('sun', 'Sun', 'nature', 'attention', '', 'attention enters when the moment fits.'),
  ('rain', 'Rain', 'nature', 'interruption', '', 'interruption enters when the moment fits.'),
  ('bee', 'Bee', 'nature', 'collective_labor', '', 'collective labor enters when the moment fits.'),
  ('frying_pan', 'Frying Pan', 'object', 'practical_pressure', '', 'practical pressure enters when the moment fits.'),
  ('battery', 'Battery', 'object', 'energy', '', 'energy enters when the moment fits.'),
  ('mirror', 'Mirror', 'object', 'self_reflection', '', 'Shows the thing looking back at itself.'),
  ('window', 'Window', 'object', 'perspective', '', 'perspective enters when the moment fits.'),
  ('door', 'Door', 'object', 'opportunity', '', 'opportunity enters when the moment fits.'),
  ('chair', 'Chair', 'object', 'overlooked_waiting', '', 'overlooked waiting enters when the moment fits.'),
  ('printer', 'Printer', 'object', 'bureaucratic_failure', '', 'bureaucratic failure enters when the moment fits.'),
  ('algorithm', 'Algorithm', 'infrastructure', 'pattern_consequence', '', 'pattern consequence enters when the moment fits.'),
  ('power_grid', 'Power Grid', 'infrastructure', 'dependency', '', 'dependency enters when the moment fits.'),
  ('elevator', 'Elevator', 'infrastructure', 'forced_proximity', '', 'forced proximity enters when the moment fits.'),
  ('curiosity_rover', 'Curiosity Rover', 'exploration', 'fieldwork', 'C', 'Collects evidence with dust on the wheels.'),
  ('perseverance', 'Perseverance', 'exploration', 'endurance', 'P', 'endurance enters when the moment fits.'),
  ('opportunity', 'Opportunity', 'exploration', 'optimism', 'O', 'optimism enters when the moment fits.'),
  ('voyager_1', 'Voyager 1', 'exploration', 'distance', 'V', 'distance enters when the moment fits.'),
  ('voyager_2', 'Voyager 2', 'exploration', 'quiet_persistence', 'V', 'quiet persistence enters when the moment fits.'),
  ('hubble', 'Hubble', 'exploration', 'perspective', 'H', 'perspective enters when the moment fits.'),
  ('james_webb', 'James Webb', 'exploration', 'revelation', 'W', 'revelation enters when the moment fits.'),
  ('ingenuity', 'Ingenuity', 'exploration', 'improvisation', 'I', 'improvisation enters when the moment fits.'),
  ('cassini', 'Cassini', 'exploration', 'sacrifice', 'C', 'sacrifice enters when the moment fits.'),
  ('parker_solar_probe', 'Parker Solar Probe', 'exploration', 'heat', 'S', 'heat enters when the moment fits.'),
  ('dart', 'DART', 'exploration', 'intervention', 'D', 'intervention enters when the moment fits.'),
  ('philae', 'Philae', 'exploration', 'imperfect_landing', 'Φ', 'imperfect landing enters when the moment fits.'),
  ('new_horizons', 'New Horizons', 'exploration', 'threshold', 'N', 'threshold enters when the moment fits.'),
  ('ship_of_theseus', 'Ship of Theseus', 'deep', 'identity', '', 'identity enters when the moment fits.'),
  ('antikythera_mechanism', 'Antikythera Mechanism', 'deep', 'lost_knowledge', '', 'lost knowledge enters when the moment fits.'),
  ('rosetta_stone', 'Rosetta Stone', 'deep', 'translation', '', 'translation enters when the moment fits.'),
  ('gutenberg_press', 'Gutenberg Press', 'deep', 'scale', '', 'scale enters when the moment fits.'),
  ('dolly', 'Dolly', 'deep', 'replication', '', 'replication enters when the moment fits.'),
  ('eniac', 'ENIAC', 'deep', 'early_computation', '', 'early computation enters when the moment fits.'),
  ('deep_blue', 'Deep Blue', 'deep', 'strategy', '', 'strategy enters when the moment fits.')
on conflict (handle) do update set
  display_name = excluded.display_name,
  category = excluded.category,
  role = excluded.role,
  avatar = excluded.avatar,
  bio = excluded.bio,
  active = true,
  updated_at = timezone('utc', now());
