const {json, options, requireUser} = require('./_frm-auth');

exports.handler = async event => {
  const preflight = options(event);
  if (preflight) return preflight;
  if (event.httpMethod !== 'POST') return json(event, 405, {error: 'Method not allowed'});

  try {
    const auth = await requireUser(event);
    if (auth.error) return auth.error;

    const {body} = JSON.parse(event.body || '{}');
    const text = String(body || '').trim();
    if (!text || text.length > 3000) {
      return json(event, 400, {error: 'Post must be between 1 and 3000 characters'});
    }

    const {data, error} = await auth.supabase
      .from('posts')
      .insert({author_id: auth.user.id, body: text})
      .select('id, body, created_at, author:profiles!posts_author_id_fkey(id, handle, display_name, avatar_url)')
      .single();
    if (error) return json(event, 400, {error: error.message});
    return json(event, 201, {post: data});
  } catch (error) {
    return json(event, 500, {error: error.message || 'Could not publish post'});
  }
};
