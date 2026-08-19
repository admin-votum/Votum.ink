const {json, options, requireUser} = require('./_frm-auth');
const {commentSelect, presentComment, presentComments} = require('./_frm-universe-comment');

function getArticleUrl(event) {
  const url = String(event.queryStringParameters?.articleUrl || '').trim();
  return /^https?:\/\//i.test(url) && url.length <= 2048 ? url : '';
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function getCommentId(event) {
  const value = String(event.queryStringParameters?.commentId || '').trim();
  return isUuid(value) ? value : '';
}

function hasBatchSecret(event) {
  return Boolean(
    process.env.FORUM_BATCH_SECRET &&
    event.headers?.['x-forum-batch-secret'] === process.env.FORUM_BATCH_SECRET,
  );
}

function readComment(event) {
  try {
    const payload = JSON.parse(event.body || '{}');
    const articleUrl = String(payload.articleUrl || '').trim();
    const body = String(payload.body || '').trim();
    const parentCommentId = String(payload.parentCommentId || '').trim();
    const worldVoiceHandle = String(payload.worldVoiceHandle || '').trim().toLowerCase();
    return {
      articleUrl: /^https?:\/\//i.test(articleUrl) && articleUrl.length <= 2048 ? articleUrl : '',
      body,
      parentCommentId: parentCommentId && isUuid(parentCommentId) ? parentCommentId : '',
      worldVoiceHandle: /^[a-z0-9_]{2,48}$/.test(worldVoiceHandle) ? worldVoiceHandle : '',
    };
  } catch {
    return {articleUrl: '', body: '', parentCommentId: '', worldVoiceHandle: ''};
  }
}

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
        .order('created_at', {ascending: true})
        .limit(50);
      if (error) return json(event, 500, {error: error.message});
      return json(event, 200, {comments: presentComments(data)});
    }

    if (event.httpMethod === 'DELETE') {
      const commentId = getCommentId(event);
      if (!commentId) return json(event, 400, {error: 'A valid comment ID is required'});

      const articleUrl = getArticleUrl(event);
      const batchAuthorized = hasBatchSecret(event);
      let lookup = auth.supabase
        .from('universe_comments')
        .select('id, article_url')
        .eq('id', commentId);
      if (!batchAuthorized) lookup = lookup.eq('author_id', auth.user.id);
      if (articleUrl) lookup = lookup.eq('article_url', articleUrl);

      const {data: comment, error: lookupError} = await lookup.maybeSingle();
      if (lookupError) return json(event, 500, {error: lookupError.message});
      if (!comment) return json(event, 404, {error: 'Comment not found or not owned by this account'});

      const {error: deleteError} = await auth.supabase
        .from('universe_comments')
        .delete()
        .eq('id', commentId);
      if (deleteError) return json(event, 500, {error: deleteError.message});
      return json(event, 200, {deleted: true, commentId});
    }

    if (event.httpMethod !== 'POST') {
      return json(event, 405, {error: 'Method not allowed'});
    }

    const {articleUrl, body, parentCommentId, worldVoiceHandle} = readComment(event);
    if (!articleUrl) return json(event, 400, {error: 'A valid article URL is required'});
    if (!body || body.length > 1000) {
      return json(event, 400, {error: 'Comment must be between 1 and 1000 characters'});
    }

    if (parentCommentId) {
      const {data: parent, error: parentError} = await auth.supabase
        .from('universe_comments')
        .select('id')
        .eq('id', parentCommentId)
        .eq('article_url', articleUrl)
        .maybeSingle();
      if (parentError) return json(event, 500, {error: parentError.message});
      if (!parent) return json(event, 400, {error: 'The reply target was not found for this article'});
    }

    const batchAuthorized = hasBatchSecret(event);
    let worldVoiceId = '';
    if (worldVoiceHandle) {
      if (!batchAuthorized) return json(event, 403, {error: 'Concept voices are server-seeded only'});
      const {data: voice, error: voiceError} = await auth.supabase
        .from('world_voices')
        .select('id')
        .eq('handle', worldVoiceHandle)
        .eq('active', true)
        .maybeSingle();
      if (voiceError) return json(event, 500, {error: voiceError.message});
      if (!voice) return json(event, 400, {error: 'Concept voice not found'});
      worldVoiceId = voice.id;
    }

    const insert = {
      article_url: articleUrl,
      parent_id: parentCommentId || null,
      author_id: worldVoiceId ? null : auth.user.id,
      world_voice_id: worldVoiceId || null,
      body,
    };
    const {data, error} = await auth.supabase
      .from('universe_comments')
      .insert(insert)
      .select(commentSelect)
      .single();
    if (error) return json(event, 400, {error: error.message});
    return json(event, 201, {comment: presentComment(data)});
  } catch (error) {
    return json(event, 500, {error: error.message || 'Article comment unavailable'});
  }
};
