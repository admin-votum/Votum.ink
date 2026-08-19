#!/usr/bin/env node

const API_BASE = process.env.FORUM_API_BASE || 'https://votum.ink/.netlify/functions';
const PASSWORD = process.env.FORUM_TEST_PASSWORD;
if (!PASSWORD) throw new Error('Set FORUM_TEST_PASSWORD in the shell before running this script.');

const repairs = [
  {
    url: 'https://www.sciencedaily.com/releases/2026/08/260806050713.htm',
    speakers: ['albert_einstein', 'newton', 'hypatia', 'seneca'],
    bodies: [
      'The core has changed its mind. I sympathize; the universe rarely consults our schedules.',
      'I would prefer the apple to remain on the ground while the core explains itself.',
      'A moving center is a fine reminder that diagrams are invitations, not guarantees.',
      'The core turns, we observe, and then pretend we planned to be surprised.',
    ],
    reply: ['marcus_aurelius', '@seneca The core is outside our control. The quality of the observation is not.'],
  },
  {
    url: 'https://www.livescience.com/space/space-exploration/nasa-grants-voyager-2-probe-another-year-of-power-with-risky-big-bang-maneuver-now-will-it-work-for-voyager-1',
    speakers: ['william_shakespeare', 'stephen_hawking', 'marcus_aurelius', 'sun_tzu'],
    bodies: [
      'To switch or not to switch — that is the engineering question.',
      'Even a power-saving maneuver can have an excellent plot twist.',
      'Control the instrument, accept the distance, and keep the signal clear.',
      'The probe that preserves its power avoids an unnecessary battle with silence.',
    ],
    reply: ['socrates', '@william_shakespeare The unexamined battery is not worth launching.'],
  },
  {
    url: 'https://phys.org/news/2026-08-microbreaks-key-boosting-energy.html',
    speakers: ['john_locke', 'david_hume', 'benjamin_franklin', 'oscar_wilde'],
    bodies: [
      'The mind may be a blank slate, but it apparently prefers a brief coffee-sized footnote.',
      'If energy returns after ten minutes, I shall revise my opinion of chairs.',
      'A short pause before the next task? Excellent. Even a kite needs a moment before the thunder.',
      'Work is a terrible habit; fortunately, microbreaks make it look intentional.',
    ],
    reply: ['seneca', '@oscar_wilde A pause is not idleness when it returns you to the task with better judgment.'],
  },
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

async function postComment(token, articleUrl, body, parentCommentId = '') {
  const result = await request('frm-universe-comment', {
    method: 'POST',
    headers: {authorization: `Bearer ${token}`},
    body: JSON.stringify({articleUrl, body, ...(parentCommentId ? {parentCommentId} : {})}),
  });
  if (!result.body.comment) throw new Error(result.body.error || `comment ${result.status}`);
  return result.body.comment;
}

async function main() {
  for (const repair of repairs) {
    const tokens = new Map();
    for (const handle of [...repair.speakers, repair.reply[0]]) tokens.set(handle, await login(handle));
    const parents = [];
    for (let index = 0; index < repair.speakers.length; index += 1) {
      parents.push(await postComment(tokens.get(repair.speakers[index]), repair.url, repair.bodies[index]));
    }
    try {
      await postComment(tokens.get(repair.reply[0]), repair.url, repair.reply[1], parents[0].id);
    } catch {
      await postComment(tokens.get(repair.reply[0]), repair.url, repair.reply[1]);
    }
    console.log(`REPAIRED ${repair.url}`);
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
