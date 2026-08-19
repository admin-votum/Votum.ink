const {json, normalizeHandle, options, requireUser} = require('./_frm-auth');

function escapeLike(value) {
  return value.replace(/[\\%_]/g, character => `\\${character}`);
}

function profileResult(profile) {
  return {...profile, kind: 'profile'};
}

function voiceResult(voice) {
  return {
    id: voice.id,
    handle: voice.handle,
    display_name: voice.display_name,
    bio: voice.bio,
    avatar_url: `https://frm.ink/.netlify/functions/forum-voice-avatar?voice=${encodeURIComponent(voice.handle)}`,
    kind: 'voice',
    world_voice_id: voice.id,
    category: voice.category,
    role: voice.role,
  };
}

exports.handler = async event => {
  const preflight = options(event);
  if (preflight) return preflight;
  if (event.httpMethod !== 'GET') return json(event, 405, {error: 'Method not allowed'});

  try {
    const auth = await requireUser(event);
    if (auth.error) return auth.error;

    const query = String(event.queryStringParameters?.q || '').trim().toLowerCase();
    const needle = escapeLike(query);
    const profileQueries = query
      ? [
          auth.supabase.from('profiles').select('id, handle, display_name, bio, avatar_url, cover_url').ilike('handle', `%${needle}%`).limit(50),
          auth.supabase.from('profiles').select('id, handle, display_name, bio, avatar_url, cover_url').ilike('display_name', `%${needle}%`).limit(50),
        ]
      : [auth.supabase.from('profiles').select('id, handle, display_name, bio, avatar_url, cover_url').order('created_at', {ascending: false}).limit(50)];

    const [profileResults, voiceResultSet] = await Promise.all([
      Promise.all(profileQueries),
      auth.supabase
        .from('world_voices')
        .select('id, handle, display_name, bio, category, role')
        .eq('active', true)
        .order('display_name', {ascending: true})
        .limit(250),
    ]);

    const profileError = profileResults.find(result => result.error)?.error;
    if (profileError) return json(event, 500, {error: profileError.message});
    if (voiceResultSet.error) return json(event, 500, {error: voiceResultSet.error.message});

    const profiles = new Map();
    profileResults.forEach(result => (result.data || []).forEach(profile => profiles.set(profile.id, profileResult(profile))));
    const voices = (voiceResultSet.data || [])
      .filter(voice => !query || `${voice.handle} ${voice.display_name} ${voice.category} ${voice.role}`.toLowerCase().includes(query))
      .map(voiceResult);

    return json(event, 200, {
      query: normalizeHandle(query),
      people: [...profiles.values(), ...voices].slice(0, 100),
    });
  } catch (error) {
    return json(event, 500, {error: error.message || 'People search unavailable'});
  }
};
