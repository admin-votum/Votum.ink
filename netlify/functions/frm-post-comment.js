const {json, options, requireUser} = require('./_frm-auth');

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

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
        .select('id, post_id, parent_id, body, created_at, author:profiles!post_comments_author_id_fkey(id, handle, display_name, avatar_url)')
        .eq('post_id', postId)
        .order('created_at', {ascending: true})
        .limit(50);
      if (error) return json(event, 500, {error: error.message});
      return json(event, 200, {comments: data || []});
    }

    if (event.httpMethod !== 'POST') {
      return json(event, 405, {error: 'Method not allowed'});
    }

    const {postId, body, parentCommentId: rawParentCommentId} = JSON.parse(event.body || '{}');
    const text = String(body || '').trim();
    const parentCommentId = String(rawParentCommentId || '').trim();
    if (!postId) return json(event, 400, {error: 'A post id is required'});
    if (!text || text.length > 1000) {
      return json(event, 400, {error: 'Comment must be between 1 and 1000 characters'});
    }
    if (parentCommentId && !isUuid(parentCommentId)) {
      return json(event, 400, {error: 'The reply target is invalid'});
    }

    if (parentCommentId) {
      const {data: parent, error: parentError} = await auth.supabase
        .from('post_comments')
        .select('id')
        .eq('id', parentCommentId)
        .eq('post_id', postId)
        .maybeSingle();
      if (parentError) return json(event, 500, {error: parentError.message});
      if (!parent) return json(event, 400, {error: 'The reply target was not found for this post'});
    }

    const {data, error} = await auth.supabase
      .from('post_comments')
      .insert({post_id: postId, parent_id: parentCommentId || null, author_id: auth.user.id, body: text})
      .select('id, post_id, parent_id, body, created_at, author:profiles!post_comments_author_id_fkey(id, handle, display_name, avatar_url)')
      .single();
    if (error) return json(event, 400, {error: error.message});
    return json(event, 201, {comment: data});
  } catch (error) {
    return json(event, 500, {error: error.message || 'Comment unavailable'});
  }
};
