const {json, options, requireUser} = require('./_frm-auth');

exports.handler = async event => {
  const preflight = options(event);
  if (preflight) return preflight;
  if (event.httpMethod !== 'PATCH') return json(event, 405, {error: 'Method not allowed'});

  try {
    const auth = await requireUser(event);
    if (auth.error) return auth.error;
    const {displayName, bio, avatarUrl, coverUrl} = JSON.parse(event.body || '{}');
    const updates = {
      display_name: String(displayName || '').trim().slice(0, 64),
      bio: String(bio || '').trim().slice(0, 280),
    };
    if (avatarUrl !== undefined) updates.avatar_url = String(avatarUrl || '').trim().slice(0, 2048) || null;
    if (coverUrl !== undefined) updates.cover_url = String(coverUrl || '').trim().slice(0, 2048) || null;
    const {data, error} = await auth.supabase
      .from('profiles')
      .update(updates)
      .eq('id', auth.user.id)
      .select('id, handle, display_name, bio, avatar_url, cover_url, created_at')
      .single();
    if (error) return json(event, 400, {error: error.message});
    return json(event, 200, {profile: data});
  } catch (error) {
    return json(event, 500, {error: error.message || 'Profile unavailable'});
  }
};
