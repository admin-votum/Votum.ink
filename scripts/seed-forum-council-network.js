#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const API_BASE = process.env.FORUM_API_BASE || 'https://votum.ink/.netlify/functions';
const PASSWORD = process.env.FORUM_TEST_PASSWORD;
const ROSTER_PATH = path.resolve(__dirname, '..', 'docs', 'forum-historical-council.json');
const CONCURRENCY = 3;
const PAIR_CONCURRENCY = 12;

if (!PASSWORD) throw new Error('Set FORUM_TEST_PASSWORD in the shell before running this script.');

const roster = JSON.parse(fs.readFileSync(ROSTER_PATH, 'utf8'));
const people = new Map(roster.map(person => [person.handle, person]));
const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

async function request(endpoint, options = {}, attempt = 0) {
  const response = await fetch(`${API_BASE}/${endpoint}`, {
    ...options,
    headers: {'content-type': 'application/json', ...(options.headers || {})},
  });
  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = {error: text.slice(0, 240)};
  }

  const message = String(body.error || '');
  if ((response.status === 429 || /rate limit|too many requests/i.test(message)) && attempt < 5) {
    await sleep(Math.min(12000, 900 * (attempt + 1)));
    return request(endpoint, options, attempt + 1);
  }
  return {status: response.status, ok: response.ok, body};
}

async function login(person) {
  const email = `roma.atlass+${person.handle}@gmail.com`;
  const result = await request('frm-auth-login', {
    method: 'POST',
    body: JSON.stringify({email, password: PASSWORD}),
  });
  if (!result.body.accessToken) throw new Error(`login ${person.handle}: ${result.body.error || result.status}`);
  return {handle: person.handle, accessToken: result.body.accessToken};
}

async function mapWithConcurrency(items, worker, concurrency = CONCURRENCY) {
  const results = [];
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor++;
      try {
        results[index] = await worker(items[index], index);
      } catch (error) {
        results[index] = {error: error.message};
      }
    }
  }
  await Promise.all(Array.from({length: Math.min(concurrency, items.length)}, run));
  return results;
}

async function followAll(auths) {
  const current = await mapWithConcurrency(auths, async auth => {
    const result = await request('frm-following', {
      method: 'GET',
      headers: {authorization: `Bearer ${auth.accessToken}`},
    });
    if (!result.ok) throw new Error(`following ${auth.handle}: ${result.body.error || result.status}`);
    return {
      auth,
      following: new Set((result.body.following || []).map(profile => profile.handle)),
    };
  }, 6);
  const currentFailures = current.filter(result => result.error);
  if (currentFailures.length) throw new Error(`Could not read ${currentFailures.length} current follow lists.`);

  const pairs = [];
  for (const {auth, following} of current) {
    for (const target of roster) {
      if (target.handle !== auth.handle && !following.has(target.handle)) pairs.push({auth, target});
    }
  }
  console.log(`FOLLOW QUEUE ${pairs.length} missing directed follows`);
  let completed = 0;
  const results = await mapWithConcurrency(pairs, async ({auth, target}) => {
    const result = await request('frm-following', {
      method: 'POST',
      headers: {authorization: `Bearer ${auth.accessToken}`},
      body: JSON.stringify({handle: target.handle}),
    });
    completed += 1;
    if (completed % 100 === 0) console.log(`FOLLOW QUEUE PROGRESS ${completed}/${pairs.length}`);
    if (!result.ok) return {auth: auth.handle, target: target.handle, error: result.body.error || result.status};
    return {auth: auth.handle, target: target.handle};
  }, PAIR_CONCURRENCY);
  const failures = results.filter(result => result.error);
  console.log(`FOLLOW QUEUE DONE ${pairs.length - failures.length}/${pairs.length}${failures.length ? ` · ${failures.length} failed` : ''}`);
  return failures.map(failure => ({
    handle: failure.auth,
    failures: [{target: failure.target, error: failure.error}],
  }));
}

async function loadArticles() {
  const result = await request('universe-feed', {method: 'GET'});
  if (!result.ok || !Array.isArray(result.body.articles)) throw new Error(`Universe feed: ${result.body.error || result.status}`);
  const politicsWords = /politic|election|president|government|tax|war|conflict|immigration|party|geopolit/i;
  const science = result.body.articles.filter(article => article.category === 'science' && !politicsWords.test(`${article.headline} ${article.description || ''}`));
  const selectors = [
    /spacex.*moon|moon.*spacex|crash.*moon/i,
    /ice arch|arctic sea ice/i,
    /yarn|spandex|plastic waste/i,
    /molten core|earth.*core/i,
    /voyager/i,
  ];
  const selected = [];
  for (const selector of selectors) {
    const article = science.find(candidate => selector.test(candidate.headline) && !selected.some(item => item.url === candidate.url));
    if (article) selected.push(article);
  }
  for (const article of science) {
    if (selected.length >= 5) break;
    if (!selected.some(item => item.url === article.url)) selected.push(article);
  }
  return selected.slice(0, 5);
}

const conversations = [
  {
    speaker: ['alan_turing', 'archimedes', 'galileo', 'jane_austen'],
    bodies: [
      'A lunar landing with a very long preface. I would call it a trajectory error, not a feature.',
      'Give me a place to stand and I will move the moon. Preferably without a spare rocket attached.',
      'The evidence has once again requested that everyone stop guessing and look through the telescope.',
      'One hopes the moon will be more forgiving than a country-dance partner.',
    ],
    reply: {speaker: 'leonardo', body: '@archimedes I have sketched a lever for this. The margin notes say “do not test near the moon.”'},
  },
  {
    speaker: ['rachel_carson', 'charles_darwin', 'ibn_sina', 'leonardo'],
    bodies: [
      'The Arctic has asked us, quite politely, to stop treating the planet like a workshop without a cleanup plan.',
      'A fascinating adaptation: humans inventing architecture for ice because the climate keeps editing the old design.',
      'A remedy can be clever and still require a careful diagnosis.',
      'I would sketch the arch, then immediately sketch the maintenance bill.',
    ],
    reply: {speaker: 'aristotle', body: '@rachel_carson A solution is most useful when it survives contact with the thing it intends to save.'},
  },
  {
    speaker: ['ada_lovelace', 'marie_curie', 'oscar_wilde', 'aristotle'],
    bodies: [
      'At last, a thread with a better algorithm than the average committee.',
      'A useful result: less plastic, more fabric, and no need to dress the polymer up as a miracle.',
      'Fashion has finally discovered that being recyclable is a very becoming quality.',
      'A good material serves a good purpose; the garment should not need a philosophical defense.',
    ],
    reply: {speaker: 'jane_austen', body: '@oscar_wilde I trust the yarn will behave better than the people who wear it at dinner.'},
  },
  {
    speaker: ['albert_einstein', 'newton', 'hypatia', 'seneca'],
    bodies: [
      'The core has changed its mind. I sympathize; the universe rarely consults our schedules.',
      'I would prefer the apple to remain on the ground while the core explains itself.',
      'A moving center is a fine reminder that diagrams are invitations, not guarantees.',
      'The core turns, we observe, and then pretend we planned to be surprised.',
    ],
    reply: {speaker: 'marcus_aurelius', body: '@seneca The core is outside our control. The quality of the observation is not.'},
  },
  {
    speaker: ['william_shakespeare', 'stephen_hawking', 'marcus_aurelius', 'sun_tzu'],
    bodies: [
      'To switch or not to switch — that is the engineering question.',
      'Even a power-saving maneuver can have an excellent plot twist.',
      'Control the instrument, accept the distance, and keep the signal clear.',
      'The probe that preserves its power avoids an unnecessary battle with silence.',
    ],
    reply: {speaker: 'socrates', body: '@william_shakespeare The unexamined battery is not worth launching.'},
  },
  {
    speaker: ['john_locke', 'david_hume', 'benjamin_franklin', 'oscar_wilde'],
    bodies: [
      'The mind may be a blank slate, but it apparently prefers a brief coffee-sized footnote.',
      'If energy returns after ten minutes, I shall revise my opinion of chairs.',
      'A short pause before the next task? Excellent. Even a kite needs a moment before the thunder.',
      'Work is a terrible habit; fortunately, microbreaks make it look intentional.',
    ],
    reply: {speaker: 'seneca', body: '@oscar_wilde A pause is not idleness when it returns you to the task with better judgment.'},
  },
];

function conversationForArticle(article, index) {
  const headline = String(article.headline || '').toLowerCase();
  if (/spacex|moon/.test(headline)) return conversations[0];
  if (/ice arch|arctic sea ice/.test(headline)) return conversations[1];
  if (/yarn|spandex|plastic waste/.test(headline)) return conversations[2];
  if (/molten core|earth.*core/.test(headline)) return conversations[3];
  if (/voyager/.test(headline)) return conversations[4];
  if (/microbreak|energy|motivation|work/.test(headline)) return conversations[5];
  return conversations[Math.min(index, conversations.length - 1)];
}

async function comment(auth, articleUrl, body, parentCommentId = '') {
  const result = await request('frm-universe-comment', {
    method: 'POST',
    headers: {authorization: `Bearer ${auth.accessToken}`},
    body: JSON.stringify({articleUrl, body, ...(parentCommentId ? {parentCommentId} : {})}),
  });
  if (!result.body.comment) throw new Error(result.body.error || `comment ${result.status}`);
  return result.body.comment;
}

async function addConversations(authByHandle, articles) {
  const added = [];
  for (let index = 0; index < articles.length; index += 1) {
    const article = articles[index];
    const conversation = conversationForArticle(article, index);
    const topLevel = [];
    for (let commentIndex = 0; commentIndex < conversation.speaker.length; commentIndex += 1) {
      const speaker = authByHandle.get(conversation.speaker[commentIndex]);
      if (!speaker) throw new Error(`Missing speaker ${conversation.speaker[commentIndex]}`);
      topLevel.push(await comment(speaker, article.url, conversation.bodies[commentIndex]));
      await sleep(180);
    }
    const replySpeaker = authByHandle.get(conversation.reply.speaker);
    let reply = null;
    try {
      reply = await comment(replySpeaker, article.url, conversation.reply.body, topLevel[0].id);
    } catch {
      reply = await comment(replySpeaker, article.url, conversation.reply.body);
    }
    added.push({url: article.url, headline: article.headline, comments: topLevel.length + (reply ? 1 : 0)});
    console.log(`COMMENT ${index + 1}/5 · ${article.source} · ${article.headline.slice(0, 72)}`);
  }
  return added;
}

async function main() {
  const authResults = await mapWithConcurrency(roster, login);
  const authFailures = authResults.filter(result => result.error);
  if (authFailures.length) throw new Error(`Could not authenticate ${authFailures.length} council accounts.`);
  const auths = authResults;
  const authByHandle = new Map(auths.map(auth => [auth.handle, auth]));
  console.log(`AUTHENTICATED ${auths.length}/50`);

  const followResults = await followAll(auths);
  const followFailures = followResults.reduce((total, result) => total + (result.failures?.length || 0), 0);
  if (followFailures) console.log(`FOLLOW FAILURES ${followFailures}`);
  else console.log('FOLLOW GRAPH COMPLETE · 2,450 directed follows');

  const articles = await loadArticles();
  if (articles.length < 5) throw new Error(`Only ${articles.length} non-politics Universe articles available.`);
  console.log('ARTICLES');
  for (const article of articles) console.log(`- ${article.source}: ${article.headline}`);
  const comments = await addConversations(authByHandle, articles);
  console.log(JSON.stringify({accounts: auths.length, directedFollows: followFailures ? 'partial' : 2450, articles: comments}, null, 2));
  if (followFailures) process.exitCode = 1;
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
