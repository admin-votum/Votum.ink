const {json, options, requireUser} = require('./_frm-auth');

function readArticleUrl(event) {
  try {
    const value = JSON.parse(event.body || '{}').articleUrl;
    const url = String(value || '').trim();
    if (!/^https?:\/\//i.test(url) || url.length > 2048) return '';
    return url;
  } catch {
    return '';
  }
}

exports.handler = async event => {
  const preflight = options(event);
  if (preflight) return preflight;
  if (!['POST', 'DELETE'].includes(event.httpMethod)) {
    return json(event, 405, {error: 'Method not allowed'});
  }

  try {
    const auth = await requireUser(event);
    if (auth.error) return auth.error;
    const articleUrl = readArticleUrl(event);
    if (!articleUrl) return json(event, 400, {error: 'A valid article URL is required'});

    if (event.httpMethod === 'POST') {
      const {error} = await auth.supabase.from('universe_likes').insert({
        article_url: articleUrl,
        user_id: auth.user.id,
      });
      if (error && error.code !== '23505') {
        return json(event, 400, {error: error.message});
      }
      return json(event, 201, {liked: true});
    }

    const {error} = await auth.supabase
      .from('universe_likes')
      .delete()
      .eq('article_url', articleUrl)
      .eq('user_id', auth.user.id);
    if (error) return json(event, 400, {error: error.message});
    return json(event, 200, {liked: false});
  } catch (error) {
    return json(event, 500, {error: error.message || 'Article like unavailable'});
  }
};
