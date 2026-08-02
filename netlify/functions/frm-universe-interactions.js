const {json, options, requireUser} = require('./_frm-auth');

function readUrls(event) {
  try {
    const raw = event.queryStringParameters?.urls || '[]';
    const values = JSON.parse(raw);
    if (!Array.isArray(values)) return [];
    return [...new Set(values.map(value => String(value || '').trim()).filter(value => /^https?:\/\//i.test(value) && value.length <= 2048))].slice(0, 50);
  } catch {
    return [];
  }
}

exports.handler = async event => {
  const preflight = options(event);
  if (preflight) return preflight;
  if (event.httpMethod !== 'GET') return json(event, 405, {error: 'Method not allowed'});

  try {
    const auth = await requireUser(event);
    if (auth.error) return auth.error;
    const urls = readUrls(event);
    if (!urls.length) return json(event, 200, {interactions: []});

    const [likes, comments] = await Promise.all([
      auth.supabase.from('universe_likes').select('article_url, user_id').in('article_url', urls),
      auth.supabase
        .from('universe_comments')
        .select('id, article_url, body, created_at, author:profiles!universe_comments_author_id_fkey(id, handle, display_name, avatar_url, cover_url)')
        .in('article_url', urls)
        .order('created_at', {ascending: false})
        .limit(300),
    ]);
    if (likes.error) return json(event, 500, {error: likes.error.message});
    if (comments.error) return json(event, 500, {error: comments.error.message});

    const likeCounts = (likes.data || []).reduce((counts, row) => {
      counts[row.article_url] = (counts[row.article_url] || 0) + 1;
      return counts;
    }, {});
    const liked = new Set((likes.data || []).filter(row => row.user_id === auth.user.id).map(row => row.article_url));
    const commentsByArticle = (comments.data || []).reduce((groups, comment) => {
      groups[comment.article_url] = groups[comment.article_url] || [];
      if (groups[comment.article_url].length < 3) groups[comment.article_url].push(comment);
      return groups;
    }, {});
    const commentCounts = (comments.data || []).reduce((counts, row) => {
      counts[row.article_url] = (counts[row.article_url] || 0) + 1;
      return counts;
    }, {});

    return json(event, 200, {
      interactions: urls.map(articleUrl => ({
        articleUrl,
        likes_count: likeCounts[articleUrl] || 0,
        comments_count: commentCounts[articleUrl] || 0,
        viewer_liked: liked.has(articleUrl),
        comments: commentsByArticle[articleUrl] || [],
      })),
    });
  } catch (error) {
    return json(event, 500, {error: error.message || 'Article interactions unavailable'});
  }
};
