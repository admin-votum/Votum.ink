const {json, options, requireUser} = require('./_frm-auth');

exports.handler = async event => {
  const preflight = options(event);
  if (preflight) return preflight;
  if (!['POST', 'DELETE'].includes(event.httpMethod)) {
    return json(event, 405, {error: 'Method not allowed'});
  }

  try {
    const auth = await requireUser(event);
    if (auth.error) return auth.error;
    const {postId} = JSON.parse(event.body || '{}');
    if (!postId) return json(event, 400, {error: 'A post id is required'});

    if (event.httpMethod === 'POST') {
      const {error} = await auth.supabase.from('post_reposts').insert({
        post_id: postId,
        user_id: auth.user.id,
      });
      if (error && error.code !== '23505') {
        return json(event, 400, {error: error.message});
      }
      return json(event, 201, {reposted: true});
    }

    const {error} = await auth.supabase
      .from('post_reposts')
      .delete()
      .eq('post_id', postId)
      .eq('user_id', auth.user.id);
    if (error) return json(event, 400, {error: error.message});
    return json(event, 200, {reposted: false});
  } catch (error) {
    return json(event, 500, {error: error.message || 'Repost unavailable'});
  }
};
