#!/usr/bin/env node

// Deletes only the namespaced Forum council test-room comments.
// Human comments are deleted by their owner; concept comments use the same
// protected batch path that seeded them.

const API_BASE = process.env.FORUM_API_BASE || 'https://votum.ink/.netlify/functions';
const PASSWORD = process.env.FORUM_TEST_PASSWORD;
const BATCH_SECRET = process.env.FORUM_BATCH_SECRET;
if (!PASSWORD || !BATCH_SECRET) throw new Error('Set FORUM_TEST_PASSWORD and FORUM_BATCH_SECRET before running this script.');

const articleUrls = [
  'https://www.newscientist.com/article/2583296-could-geoengineering-ice-arches-help-preserve-arctic-sea-ice/?frm_test=forum-council',
  'https://www.sciencedaily.com/releases/2026/08/260806050713.htm?frm_test=forum-council',
  'https://www.livescience.com/space/space-exploration/nasa-grants-voyager-2-probe-another-year-of-power-with-risky-big-bang-maneuver-now-will-it-work-for-voyager-1?frm_test=forum-council',
  'https://phys.org/news/2026-08-microbreaks-key-boosting-energy.html?frm_test=forum-council',
  'https://science.nasa.gov/image-article/apod/apod-2026-august-10-three-galaxy-pairs/?frm_test=forum-council',
  'https://phys.org/news/2026-08-urban-canals-temperatures-2c.html?frm_test=forum-council',
  'https://www.sciencedaily.com/releases/2026/08/260808235013.htm?frm_test=forum-council',
  'https://www.quantamagazine.org/neutrinos-from-deep-inside-earth-provide-a-new-picture-of-the-mantle-20260807/?frm_test=forum-council',
  'https://www.newscientist.com/article/2583902-earth-extremophile-can-grow-in-near-mars-like-conditions/?frm_test=forum-council',
  'https://www.livescience.com/space/astronomy/will-you-be-looking-up-on-aug-12-the-best-skywatching-day-and-night-of-the-year?frm_test=forum-council',
  'https://www.smithsonianmag.com/smart-news/a-spacex-rocket-part-just-slammed-into-the-moon-creating-a-dust-plume-and-crater-heres-what-some-scientific-instruments-saw-180989299/?frm_test=forum-council',
  'https://arstechnica.com/science/2026/08/peer-review-is-overwhelmed-can-it-survive-in-the-ai-era/?frm_test=forum-council',
  'https://news.mit.edu/2026/mit-researchers-tackle-economic-realities-fusion-power-0810?frm_test=forum-council',
  'https://www.nature.com/articles/d41586-026-02276-z?frm_test=forum-council',
  'https://science.nasa.gov/image-article/apod/apod-2026-august-11-six-moons-of-saturn/?frm_test=forum-council',
  'https://news.mit.edu/2026/hunt-dark-matter-jessica-fry-0811?frm_test=forum-council',
  'https://www.quantamagazine.org/why-are-rivers-so-mathematical-20260810/?frm_test=forum-council',
  'https://www.livescience.com/archaeology/2-400-year-old-grave-of-possible-ancient-pro-wrestler-discovered-in-turkey?frm_test=forum-council',
  'https://www.smithsonianmag.com/smart-news/off-the-coast-of-sicily-divers-discovered-a-roman-era-shipwreck-with-hundreds-of-amphorae-ancient-jars-frequently-used-to-hold-wine-180989307/?frm_test=forum-council',
];

async function request(endpoint, options = {}) {
  const response = await fetch(`${API_BASE}/${endpoint}`, {
    ...options,
    headers: {'content-type': 'application/json', ...(options.headers || {})},
  });
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); } catch { body = {error: text.slice(0, 240)}; }
  return {status: response.status, ok: response.ok, body};
}

async function login(handle) {
  const result = await request('frm-auth-login', {
    method: 'POST',
    body: JSON.stringify({email: `roma.atlass+${handle}@gmail.com`, password: PASSWORD}),
  });
  if (!result.body.accessToken) throw new Error(`login ${handle}: ${result.body.error || result.status}`);
  return result.body.accessToken;
}

async function loadComments(token, articleUrl) {
  const result = await request(`frm-universe-comment?articleUrl=${encodeURIComponent(articleUrl)}`, {
    headers: {authorization: `Bearer ${token}`},
  });
  if (!result.ok) throw new Error(`load ${articleUrl}: ${result.body.error || result.status}`);
  return result.body.comments || [];
}

async function deleteComment(token, articleUrl, id) {
  const query = `commentId=${encodeURIComponent(id)}&articleUrl=${encodeURIComponent(articleUrl)}`;
  const result = await request(`frm-universe-comment?${query}`, {
    method: 'DELETE',
    headers: {
      authorization: `Bearer ${token}`,
      'x-forum-batch-secret': BATCH_SECRET,
    },
  });
  if (result.status === 404) return false;
  if (!result.ok) throw new Error(`delete ${id}: ${result.body.error || result.status}`);
  return true;
}

async function main() {
  const viewerToken = await login('socrates');
  const tokenByHandle = new Map([['socrates', viewerToken]]);
  const getToken = async handle => {
    if (!tokenByHandle.has(handle)) tokenByHandle.set(handle, await login(handle));
    return tokenByHandle.get(handle);
  };

  let deleted = 0;
  for (const articleUrl of articleUrls) {
    const comments = await loadComments(viewerToken, articleUrl);
    let removed = 0;
    // Children are newer than their parent. Delete newest first so the
    // database's cascade cannot remove a comment before its owner handles it.
    const ordered = [...comments].sort((left, right) =>
      new Date(right.created_at).getTime() - new Date(left.created_at).getTime(),
    );
    for (const comment of ordered) {
      const authorHandle = comment.author?.handle;
      if (!authorHandle) continue;
      const token = comment.author.kind === 'voice'
        ? viewerToken
        : await getToken(authorHandle);
      if (await deleteComment(token, articleUrl, comment.id)) {
        deleted += 1;
        removed += 1;
      }
    }
    console.log(`RESET ${removed} · ${articleUrl}`);
  }
  console.log(`RESET COMPLETE · deleted ${deleted} namespaced council comments from ${articleUrls.length} rooms`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
