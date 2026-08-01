const {json, options, requireUser} = require('./_frm-auth');

exports.handler = async event => {
  const preflight = options(event);
  if (preflight) return preflight;
  if (event.httpMethod !== 'GET') return json(event, 405, {error: 'Method not allowed'});

  try {
    const auth = await requireUser(event);
    if (auth.error) return auth.error;

    const {data: follows, error: followsError} = await auth.supabase
      .from('follows')
      .select('following_id')
      .eq('follower_id', auth.user.id);
    if (followsError) return json(event, 500, {error: followsError.message});

    const authorIds = [auth.user.id, ...(follows || []).map(row => row.following_id)];
    const {data: posts, error: postsError} = await auth.supabase
      .from('posts')
      .select('id, body, created_at, author:profiles!posts_author_id_fkey(id, handle, display_name, avatar_url)')
      .in('author_id', authorIds)
      .order('created_at', {ascending: false})
      .limit(100);
    if (postsError) return json(event, 500, {error: postsError.message});

    return json(event, 200, {posts: posts || []});
  } catch (error) {
    return json(event, 500, {error: error.message || 'Following feed unavailable'});
  }
};
