const commentSelect = 'id, article_url, parent_id, body, created_at, author:profiles!universe_comments_author_id_fkey(id, handle, display_name, avatar_url, cover_url), world_voice:world_voices!universe_comments_world_voice_id_fkey(id, handle, display_name, category, role, avatar, bio)';

function presentComment(comment) {
  if (!comment.world_voice) return comment;
  return {
    ...comment,
    author: {
      id: comment.world_voice.id,
      handle: comment.world_voice.handle,
      display_name: comment.world_voice.display_name,
      avatar_url: null,
      cover_url: null,
      kind: 'voice',
      world_voice_id: comment.world_voice.id,
      category: comment.world_voice.category,
      role: comment.world_voice.role,
    },
  };
}

function presentComments(comments) {
  return (comments || []).map(presentComment);
}

module.exports = {commentSelect, presentComment, presentComments};
