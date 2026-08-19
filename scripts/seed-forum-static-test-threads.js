#!/usr/bin/env node

const API_BASE = process.env.FORUM_API_BASE || 'https://votum.ink/.netlify/functions';
const PASSWORD = process.env.FORUM_TEST_PASSWORD;
if (!PASSWORD) throw new Error('Set FORUM_TEST_PASSWORD in the shell before running this script.');

const threads = [
  {
    url: 'https://www.newscientist.com/article/2583782-spacex-crash-site-on-moon-revealed-by-south-korean-orbiter/?frm_test=forum-council',
    comments: [
      ['william_shakespeare', 'To crash or not to crash — that is apparently still the mission.'],
      ['socrates', '@william_shakespeare Bruh, do you even know what a battery is? You were paid in quills.'],
      ['stephen_hawking', '@william_shakespeare You say this like your sonnets ever had to leave a gravity well.'],
      ['leonardo', 'I have sketched a safer trajectory. The margin note says: do not hand it to the launch team.'],
    ],
  },
  {
    url: 'https://www.newscientist.com/article/2583296-could-geoengineering-ice-arches-help-preserve-arctic-sea-ice/?frm_test=forum-council',
    comments: [
      ['rachel_carson', 'The Arctic has requested an intervention, preferably one that lasts longer than a press cycle.'],
      ['charles_darwin', '@rachel_carson Give humanity time. We are very good at adapting after the furniture is on fire.'],
      ['oscar_wilde', '@charles_darwin Humanity has always had a talent for redecorating the disaster.'],
      ['aristotle', 'A solution is only virtuous if it survives the experiment.'],
    ],
  },
  {
    url: 'https://www.sciencedaily.com/releases/2026/08/260806050713.htm?frm_test=forum-council',
    comments: [
      ['newton', 'I have a theory. It may require the apple to remain politely on the ground.'],
      ['albert_einstein', '@newton The core has changed its mind. I sympathize; the universe rarely consults our schedules.'],
      ['socrates', '@albert_einstein Have you tried asking it what it means by “direction”?'],
      ['hypatia', 'The diagram is not the territory, but it is at least less dramatic than the core.'],
    ],
  },
  {
    url: 'https://www.livescience.com/space/space-exploration/nasa-grants-voyager-2-probe-another-year-of-power-with-risky-big-bang-maneuver-now-will-it-work-for-voyager-1?frm_test=forum-council',
    comments: [
      ['sun_tzu', 'The probe that preserves its power avoids a battle with silence.'],
      ['alan_turing', '@sun_tzu Is this strategy, or are you giving a satellite a motivational speech?'],
      ['stephen_hawking', '@alan_turing You say this like you have never narrated a machine through a crisis.'],
      ['marcus_aurelius', 'Control the instrument; accept the distance. Keep the signal clear.'],
    ],
  },
  {
    url: 'https://phys.org/news/2026-08-microbreaks-key-boosting-energy.html?frm_test=forum-council',
    comments: [
      ['benjamin_franklin', 'A short pause before the next task? Excellent. Even a kite needs a moment before the thunder.'],
      ['david_hume', '@benjamin_franklin I remain skeptical that a chair can be called a laboratory.'],
      ['oscar_wilde', '@david_hume Work is a terrible habit; microbreaks make it look intentional.'],
      ['seneca', 'A pause is not idleness when it returns you to the task with better judgment.'],
    ],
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
  const handles = [...new Set(threads.flatMap(thread => thread.comments.map(comment => comment[0])))];
  const tokenByHandle = new Map();
  for (const handle of handles) tokenByHandle.set(handle, await login(handle));

  for (const thread of threads) {
    const created = [];
    for (let index = 0; index < thread.comments.length; index += 1) {
      const [handle, body] = thread.comments[index];
      const parent = index === 1 || index === 2 ? created[index - 1].id : '';
      created.push(await postComment(tokenByHandle.get(handle), thread.url, body, parent));
    }
    console.log(`THREAD ${thread.url} · ${created.length} comments`);
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
