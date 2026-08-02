const {json, options, requireUser} = require('./_frm-auth');

function getArticleUrl(event) {
  const url = String(event.queryStringParameters?.articleUrl || '').trim();
  return /^https?:\/\//i.test(url) && url.length <= 2048 ? url : '';
}

function readComment(event) {
  try {
    const payload = JSON.parse(event.body || '{}');
    const articleUrl = String(payload.articleUrl || '').trim();
    const body = String(payload.body || '').trim();
    return {
      articleUrl: /^https?:\/\//i.test(articleUrl) && articleUrl.length <= 2048 ? articleUrl : '',
      body,
    };
  } catch {
    return {articleUrl: '', body: ''};
  }
}

const commentSelect = 'id, article_url, body, created_at, author:profiles!universe_comments_author_id_fkey(id, handle, display_name, avatar_url, cover_url)';

exports.handler = async event => {
  const preflight = options(event);
  if (preflight) return preflight;

  try {
    const auth = await requireUser(event);
    if (auth.error) return auth.error;

    if (event.httpMethod === 'GET') {
      const articleUrl = getArticleUrl(event);
      if (!articleUrl) return json(event, 400, {error: 'A valid article URL is required'});
      const {data, error} = await auth.supabase
        .from('universe_comments')
        .select(commentSelect)
        .eq('article_url', articleUrl)
        .order('created_at', {ascending: false})
        .limit(50);
      if (error) return json(event, 500, {error: error.message});
      return json(event, 200, {comments: data || []});
    }

    if (event.httpMethod !== 'POST') {
      return json(event, 405, {error: 'Method not allowed'});
    }

    const {articleUrl, body} = readComment(event);
    if (!articleUrl) return json(event, 400, {error: 'A valid article URL is required'});
    if (!body || body.length > 1000) {
      return json(event, 400, {error: 'Comment must be between 1 and 1000 characters'});
    }

    const {data, error} = await auth.supabase
      .from('universe_comments')
      .insert({article_url: articleUrl, author_id: auth.user.id, body})
      .select(commentSelect)
      .single();
    if (error) return json(event, 400, {error: error.message});
    return json(event, 201, {comment: data});
  } catch (error) {
    return json(event, 500, {error: error.message || 'Article comment unavailable'});
  }
};
