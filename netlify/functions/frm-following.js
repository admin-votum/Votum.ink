const {json, normalizeHandle, options, requireUser} = require('./_frm-auth');

function profileResult(value) {
  return value ? {...value, kind: 'profile'} : null;
}

function voiceResult(value) {
  return value
    ? {
        id: value.id,
        handle: value.handle,
        display_name: value.display_name,
        bio: value.bio,
        avatar_url: value.avatar_url,
        kind: 'voice',
        world_voice_id: value.id,
      }
    : null;
}

exports.handler = async event => {
  const preflight = options(event);
  if (preflight) return preflight;

  try {
    const auth = await requireUser(event);
    if (auth.error) return auth.error;

    if (event.httpMethod === 'GET') {
      const [profiles, voices] = await Promise.all([
        auth.supabase
          .from('follows')
          .select('created_at, following:profiles!follows_following_id_fkey(id, handle, display_name, bio, avatar_url, cover_url)')
          .eq('follower_id', auth.user.id)
          .not('following_id', 'is', null),
        auth.supabase
          .from('follows')
          .select('created_at, voice:world_voices!follows_world_voice_id_fkey(id, handle, display_name, bio, avatar)')
          .eq('follower_id', auth.user.id)
          .not('world_voice_id', 'is', null),
      ]);
      if (profiles.error) return json(event, 500, {error: profiles.error.message});
      if (voices.error) return json(event, 500, {error: voices.error.message});

      const following = [
        ...(profiles.data || []).map(row => ({
          created_at: row.created_at,
          profile: profileResult(row.following),
        })),
        ...(voices.data || []).map(row => ({
          created_at: row.created_at,
          profile: voiceResult(row.voice),
        })),
      ]
        .filter(row => row.profile)
        .sort((left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime())
        .map(row => row.profile);

      return json(event, 200, {following});
    }

    if (event.httpMethod !== 'POST' && event.httpMethod !== 'DELETE') {
      return json(event, 405, {error: 'Method not allowed'});
    }

    const body = JSON.parse(event.body || '{}');
    const requestedHandle = normalizeHandle(body.handle);
    if (!requestedHandle) return json(event, 400, {error: 'A forum handle is required'});

    const [profileLookup, voiceLookup] = await Promise.all([
      auth.supabase
        .from('profiles')
        .select('id, handle, display_name, bio, avatar_url, cover_url')
        .eq('handle', requestedHandle)
        .maybeSingle(),
      auth.supabase
        .from('world_voices')
        .select('id, handle, display_name, bio, avatar')
        .eq('handle', requestedHandle)
        .eq('active', true)
        .maybeSingle(),
    ]);
    if (profileLookup.error) return json(event, 500, {error: profileLookup.error.message});
    if (voiceLookup.error) return json(event, 500, {error: voiceLookup.error.message});

    const target = profileLookup.data
      ? {kind: 'profile', value: profileLookup.data}
      : voiceLookup.data
        ? {kind: 'voice', value: voiceLookup.data}
        : null;
    if (!target) return json(event, 404, {error: `No forum profile or world voice found for @${requestedHandle}`});

    if (target.kind === 'profile' && target.value.id === auth.user.id) {
      return json(event, 400, {error: 'You cannot follow yourself'});
    }

    const targetProfile = target.kind === 'profile'
      ? profileResult(target.value)
      : voiceResult(target.value);

    if (event.httpMethod === 'POST') {
      const payload = target.kind === 'profile'
        ? {follower_id: auth.user.id, following_id: target.value.id}
        : {follower_id: auth.user.id, world_voice_id: target.value.id};
      const {error} = await auth.supabase.from('follows').insert(payload);
      if (error && error.code !== '23505') return json(event, 400, {error: error.message});
      return json(event, 201, {following: targetProfile, alreadyFollowing: error?.code === '23505'});
    }

    const query = auth.supabase
      .from('follows')
      .delete()
      .eq('follower_id', auth.user.id);
    const {error} = target.kind === 'profile'
      ? await query.eq('following_id', target.value.id)
      : await query.eq('world_voice_id', target.value.id);
    if (error) return json(event, 400, {error: error.message});
    return json(event, 200, {following: targetProfile, removed: true});
  } catch (error) {
    return json(event, 500, {error: error.message || 'Following request failed'});
  }
};
