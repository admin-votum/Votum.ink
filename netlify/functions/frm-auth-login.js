const {getClient, json, options} = require('./_frm-auth');

exports.handler = async event => {
  const preflight = options(event);
  if (preflight) return preflight;
  if (event.httpMethod !== 'POST') return json(event, 405, {error: 'Method not allowed'});

  try {
    const {email, password} = JSON.parse(event.body || '{}');
    const supabase = getClient(event);
    const {data, error} = await supabase.auth.signInWithPassword({
      email: String(email || '').trim().toLowerCase(),
      password: String(password || ''),
    });

    if (error || !data.session || !data.user) {
      return json(event, 401, {error: error?.message || 'Invalid credentials'});
    }

    return json(event, 200, {
      user: {id: data.user.id, email: data.user.email},
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at || null,
    });
  } catch (error) {
    return json(event, 500, {error: error.message || 'Login failed'});
  }
};
