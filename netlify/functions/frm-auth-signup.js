const {getClient, json, normalizeHandle, options} = require('./_frm-auth');

exports.handler = async event => {
  const preflight = options(event);
  if (preflight) return preflight;
  if (event.httpMethod !== 'POST') return json(event, 405, {error: 'Method not allowed'});

  try {
    const {email, password, handle, displayName} = JSON.parse(event.body || '{}');
    const normalizedHandle = normalizeHandle(handle);

    if (!/^\S+@\S+\.\S+$/.test(String(email || ''))) {
      return json(event, 400, {error: 'A valid email is required'});
    }
    if (String(password || '').length < 10) {
      return json(event, 400, {error: 'Password must be at least 10 characters'});
    }
    if (!/^[a-z0-9_]{3,32}$/.test(normalizedHandle)) {
      return json(event, 400, {error: 'Forum handle must be 3–32 lowercase letters, numbers, or underscores'});
    }

    const supabase = getClient(event);
    const {data, error} = await supabase.auth.signUp({
      email: String(email).trim().toLowerCase(),
      password: String(password),
      options: {
        emailRedirectTo: 'https://frm.ink',
        data: {
          handle: normalizedHandle,
          display_name: String(displayName || '').trim().slice(0, 64),
        },
      },
    });

    if (error) {
      const message = /already registered|already exists/i.test(error.message)
        ? 'That email or handle is already in use'
        : error.message;
      return json(event, 400, {error: message});
    }

    return json(event, 201, {
      user: data.user ? {id: data.user.id, email: data.user.email} : null,
      accessToken: data.session?.access_token || null,
      refreshToken: data.session?.refresh_token || null,
      emailConfirmationRequired: !data.session,
    });
  } catch (error) {
    return json(event, 500, {error: error.message || 'Signup failed'});
  }
};
