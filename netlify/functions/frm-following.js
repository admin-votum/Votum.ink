const {json, normalizeHandle, options, requireUser} = require('./_frm-auth');

exports.handler = async event => {
  const preflight = options(event);
  if (preflight) return preflight;

  try {
    const auth = await requireUser(event);
    if (auth.error) return auth.error;

    if (event.httpMethod === 'GET') {
      const {data, error} = await auth.supabase
        .from('follows')
        .select('created_at, following:profiles!follows_following_id_fkey(id, handle, display_name, bio, avatar_url)')
        .eq('follower_id', auth.user.id)
        .order('created_at', {ascending: false});
      if (error) return json(event, 500, {error: error.message});
      return json(event, 200, {following: (data || []).map(row => row.following)});
    }

    const body = JSON.parse(event.body || '{}');
    const requestedHandle = normalizeHandle(body.handle);
    if (!requestedHandle) return json(event, 400, {error: 'A frm handle is required'});

    const {data: target, error: targetError} = await auth.supabase
      .from('profiles')
      .select('id, handle, display_name, bio, avatar_url')
      .eq('handle', requestedHandle)
      .single();
    if (targetError || !target) return json(event, 404, {error: 'frm account not found'});
    if (target.id === auth.user.id) return json(event, 400, {error: 'You cannot follow yourself'});

    if (event.httpMethod === 'POST') {
      const {error} = await auth.supabase.from('follows').insert({
        follower_id: auth.user.id,
        following_id: target.id,
      });
      if (error && error.code !== '23505') return json(event, 400, {error: error.message});
      return json(event, 201, {following: target});
    }

    if (event.httpMethod === 'DELETE') {
      const {error} = await auth.supabase
        .from('follows')
        .delete()
        .eq('follower_id', auth.user.id)
        .eq('following_id', target.id);
      if (error) return json(event, 400, {error: error.message});
      return json(event, 200, {following: target, removed: true});
    }

    return json(event, 405, {error: 'Method not allowed'});
  } catch (error) {
    return json(event, 500, {error: error.message || 'Following request failed'});
  }
};
