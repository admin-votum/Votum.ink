const {json, options, requireUser} = require('./_frm-auth');

exports.handler = async event => {
  const preflight = options(event);
  if (preflight) return preflight;

  try {
    const auth = await requireUser(event);
    if (auth.error) return auth.error;

    if (event.httpMethod === 'GET') {
      const postId = event.queryStringParameters?.postId;
      if (!postId) return json(event, 400, {error: 'A post id is required'});
      const {data, error} = await auth.supabase
        .from('post_comments')
        .select('id, post_id, body, created_at, author:profiles!post_comments_author_id_fkey(id, handle, display_name, avatar_url)')
        .eq('post_id', postId)
        .order('created_at', {ascending: false})
        .limit(50);
      if (error) return json(event, 500, {error: error.message});
      return json(event, 200, {comments: data || []});
    }

    if (event.httpMethod !== 'POST') {
      return json(event, 405, {error: 'Method not allowed'});
    }

    const {postId, body} = JSON.parse(event.body || '{}');
    const text = String(body || '').trim();
    if (!postId) return json(event, 400, {error: 'A post id is required'});
    if (!text || text.length > 1000) {
      return json(event, 400, {error: 'Comment must be between 1 and 1000 characters'});
    }

    const {data, error} = await auth.supabase
      .from('post_comments')
      .insert({post_id: postId, author_id: auth.user.id, body: text})
      .select('id, post_id, body, created_at, author:profiles!post_comments_author_id_fkey(id, handle, display_name, avatar_url)')
      .single();
    if (error) return json(event, 400, {error: error.message});
    return json(event, 201, {comment: data});
  } catch (error) {
    return json(event, 500, {error: error.message || 'Comment unavailable'});
  }
};
