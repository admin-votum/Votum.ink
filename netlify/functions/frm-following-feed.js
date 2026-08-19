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

    const authorIds = [auth.user.id, ...(follows || []).map(row => row.following_id).filter(Boolean)];
    const {data: posts, error: postsError} = await auth.supabase
      .from('posts')
      .select('id, body, created_at, author:profiles!posts_author_id_fkey(id, handle, display_name, avatar_url)')
      .in('author_id', authorIds)
      .order('created_at', {ascending: false})
      .limit(100);
    if (postsError) return json(event, 500, {error: postsError.message});

    const postIds = (posts || []).map(post => post.id);
    if (!postIds.length) return json(event, 200, {posts: []});

    const [likes, reposts, comments] = await Promise.all([
      auth.supabase.from('post_likes').select('post_id, user_id').in('post_id', postIds),
      auth.supabase.from('post_reposts').select('post_id, user_id').in('post_id', postIds),
      auth.supabase
        .from('post_comments')
        .select('id, post_id, parent_id, body, created_at, author:profiles!post_comments_author_id_fkey(id, handle, display_name, avatar_url)')
        .in('post_id', postIds)
        .order('created_at', {ascending: false})
        .limit(300),
    ]);
    if (likes.error) return json(event, 500, {error: likes.error.message});
    if (reposts.error) return json(event, 500, {error: reposts.error.message});
    if (comments.error) return json(event, 500, {error: comments.error.message});

    const countByPost = rows => rows.reduce((counts, row) => {
      counts[row.post_id] = (counts[row.post_id] || 0) + 1;
      return counts;
    }, {});
    const likeCounts = countByPost(likes.data || []);
    const repostCounts = countByPost(reposts.data || []);
    const liked = new Set((likes.data || []).filter(row => row.user_id === auth.user.id).map(row => row.post_id));
    const reposted = new Set((reposts.data || []).filter(row => row.user_id === auth.user.id).map(row => row.post_id));
    const commentsByPost = (comments.data || []).reduce((groups, comment) => {
      groups[comment.post_id] = groups[comment.post_id] || [];
      if (groups[comment.post_id].length < 3) groups[comment.post_id].push(comment);
      return groups;
    }, {});

    return json(event, 200, {
      posts: (posts || []).map(post => ({
        ...post,
        likes_count: likeCounts[post.id] || 0,
        reposts_count: repostCounts[post.id] || 0,
        comments_count: (comments.data || []).filter(comment => comment.post_id === post.id).length,
        viewer_liked: liked.has(post.id),
        viewer_reposted: reposted.has(post.id),
        comments: commentsByPost[post.id] || [],
      })),
    });
  } catch (error) {
    return json(event, 500, {error: error.message || 'Following feed unavailable'});
  }
};
