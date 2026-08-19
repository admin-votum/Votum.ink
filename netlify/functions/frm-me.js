const {json, options, requireUser} = require('./_frm-auth');

exports.handler = async event => {
  const preflight = options(event);
  if (preflight) return preflight;
  if (event.httpMethod !== 'GET') return json(event, 405, {error: 'Method not allowed'});

  try {
    const auth = await requireUser(event);
    if (auth.error) return auth.error;

    const {data: profile, error} = await auth.supabase
      .from('profiles')
      .select('id, handle, display_name, bio, avatar_url, cover_url, created_at')
      .eq('id', auth.user.id)
      .single();

    if (error) return json(event, 500, {error: error.message});
    return json(event, 200, {user: {id: auth.user.id, email: auth.user.email}, profile});
  } catch (error) {
    return json(event, 500, {error: error.message || 'Could not load account'});
  }
};
