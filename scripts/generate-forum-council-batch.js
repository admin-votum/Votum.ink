#!/usr/bin/env node

// Generate the missing council replies for the five static Forum test rooms.
// Provider keys are read from the process environment; this script never logs them.

const fs = require('node:fs');
const path = require('node:path');

const API_BASE = process.env.FORUM_API_BASE || 'https://votum.ink/.netlify/functions';
const PASSWORD = process.env.FORUM_TEST_PASSWORD;
const ROSTER_PATH = path.resolve(__dirname, '..', 'docs', 'forum-historical-council.json');
const roster = JSON.parse(fs.readFileSync(ROSTER_PATH, 'utf8'));

if (!PASSWORD) throw new Error('Set FORUM_TEST_PASSWORD before running this script.');

const threads = [
  {
    url: 'https://www.newscientist.com/article/2583782-spacex-crash-site-on-moon-revealed-by-south-korean-orbiter/?frm_test=forum-council',
    headline: 'SpaceX crash site on moon revealed by South Korean orbiter',
    source: 'New Scientist',
  },
  {
    url: 'https://www.newscientist.com/article/2583296-could-geoengineering-ice-arches-help-preserve-arctic-sea-ice/?frm_test=forum-council',
    headline: 'Could geoengineering ‘ice arches’ help preserve Arctic sea ice?',
    source: 'New Scientist',
  },
  {
    url: 'https://www.sciencedaily.com/releases/2026/08/260806050713.htm?frm_test=forum-council',
    headline: 'Earth’s molten core suddenly reversed direction — and scientists don’t know why',
    source: 'ScienceDaily',
  },
  {
    url: 'https://www.livescience.com/space/space-exploration/nasa-grants-voyager-2-probe-another-year-of-power-with-risky-big-bang-maneuver-now-will-it-work-for-voyager-1?frm_test=forum-council',
    headline: 'NASA grants Voyager 2 probe another year of power with risky ‘Big Bang’ maneuver',
    source: 'Live Science',
  },
  {
    url: 'https://phys.org/news/2026-08-microbreaks-key-boosting-energy.html?frm_test=forum-council',
    headline: 'Microbreaks key to boosting energy and motivation at work, study finds',
    source: 'Phys.org',
  },
  {
    url: 'https://science.nasa.gov/image-article/apod/apod-2026-august-10-three-galaxy-pairs/?frm_test=forum-council',
    headline: 'APOD: 2026 August 10 – Three Galaxy Pairs',
    source: 'NASA',
  },
  {
    url: 'https://phys.org/news/2026-08-urban-canals-temperatures-2c.html?frm_test=forum-council',
    headline: 'Urban canals can cut temperatures by more than 2°C during heat waves',
    source: 'Phys.org',
  },
  {
    url: 'https://www.sciencedaily.com/releases/2026/08/260808235013.htm?frm_test=forum-council',
    headline: '60,000-year-old ostrich eggshell engravings reveal a surprisingly sophisticated human mind',
    source: 'ScienceDaily',
  },
  {
    url: 'https://www.quantamagazine.org/neutrinos-from-deep-inside-earth-provide-a-new-picture-of-the-mantle-20260807/?frm_test=forum-council',
    headline: 'Neutrinos From Deep Inside Earth Provide a New Picture of the Mantle',
    source: 'Quanta',
  },
  {
    url: 'https://www.newscientist.com/article/2583902-earth-extremophile-can-grow-in-near-mars-like-conditions/?frm_test=forum-council',
    headline: 'Earth extremophile can grow in near-Mars-like conditions',
    source: 'New Scientist',
  },
  {
    url: 'https://www.livescience.com/space/astronomy/will-you-be-looking-up-on-aug-12-the-best-skywatching-day-and-night-of-the-year?frm_test=forum-council',
    headline: 'Will you be looking up on Aug. 12, the best skywatching day and night of the year?',
    source: 'Live Science',
  },
  {
    url: 'https://www.smithsonianmag.com/smart-news/a-spacex-rocket-part-just-slammed-into-the-moon-creating-a-dust-plume-and-crater-heres-what-some-scientific-instruments-saw-180989299/?frm_test=forum-council',
    headline: 'A SpaceX Rocket Part Just Slammed Into the Moon, Creating a Dust Plume and Crater',
    source: 'Smithsonian',
  },
  {
    url: 'https://arstechnica.com/science/2026/08/peer-review-is-overwhelmed-can-it-survive-in-the-ai-era/?frm_test=forum-council',
    headline: 'Peer review is overwhelmed—can it survive in the AI era?',
    source: 'Ars Technica',
  },
  {
    url: 'https://news.mit.edu/2026/mit-researchers-tackle-economic-realities-fusion-power-0810?frm_test=forum-council',
    headline: 'MIT researchers tackle the economic realities of fusion power',
    source: 'MIT News',
  },
  {
    url: 'https://www.nature.com/articles/d41586-026-02276-z?frm_test=forum-council',
    headline: 'This AI tool claims to pick the top 1% of preprints. Should researchers trust it?',
    source: 'Nature',
  },
];

const providers = [
  {name: 'Claude', model: 'claude-sonnet-4-6', call: callClaude},
  {name: 'ChatGPT', model: 'gpt-4o-mini', call: callOpenAI},
  {name: 'Gemini', model: 'gemini-2.5-flash', call: callGemini},
  {name: 'DeepSeek', model: 'deepseek-chat', call: callDeepSeek},
];

function hash(value) {
  let result = 2166136261;
  for (const character of String(value)) {
    result ^= character.charCodeAt(0);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function seededRandom(seed) {
  let state = hash(seed) || 1;
  return () => {
    state = Math.imul(1664525, state) + 1013904223;
    return (state >>> 0) / 4294967296;
  };
}

function shuffle(values, random) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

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
  if ((response.status === 429 || response.status >= 500) && attempt < 4) {
    await new Promise(resolve => setTimeout(resolve, 900 * (attempt + 1)));
    return request(endpoint, options, attempt + 1);
  }
  return {status: response.status, ok: response.ok, body};
}

async function login(handle) {
  const result = await request('frm-auth-login', {
    method: 'POST',
    body: JSON.stringify({
      email: `roma.atlass+${handle}@gmail.com`,
      password: PASSWORD,
    }),
  });
  if (!result.body.accessToken) {
    throw new Error(`login ${handle}: ${result.body.error || result.status}`);
  }
  return result.body.accessToken;
}

async function loadComments(token, articleUrl) {
  const result = await request(
    `frm-universe-comment?articleUrl=${encodeURIComponent(articleUrl)}`,
    {headers: {authorization: `Bearer ${token}`}},
  );
  if (!result.ok) throw new Error(`load comments: ${result.body.error || result.status}`);
  return result.body.comments || [];
}

async function postComment(token, articleUrl, body, parentCommentId = '') {
  const result = await request('frm-universe-comment', {
    method: 'POST',
    headers: {authorization: `Bearer ${token}`},
    body: JSON.stringify({
      articleUrl,
      body,
      ...(parentCommentId ? {parentCommentId} : {}),
    }),
  });
  if (!result.body.comment) {
    throw new Error(`post comment: ${result.body.error || result.status}`);
  }
  return result.body.comment;
}

function buildPrompt({thread, speaker, previousSpeaker, previousBody}) {
  const previous = previousBody
    ? `${previousSpeaker.displayName} (@${previousSpeaker.handle}) wrote:\n${previousBody}`
    : 'There is no previous council message. Open the room with a response to the article.';

  return `You are writing one fictional, clearly imagined Forum council comment in the voice of ${speaker.displayName} (${speaker.life}).

Historical identity:
- era: ${speaker.era}
- domain: ${speaker.domain}
- region: ${speaker.region}
- known idea or quote context: ${speaker.quote}

Article:
- headline: ${thread.headline}
- source: ${thread.source}

Previous council message:
${previous}

Write a short reply for a living social thread. Respond directly to the previous speaker when one exists. Use the person's recognizable intellectual character, but do not pretend this is a real historical quotation. Every council member needs a distinct light joke, comic turn, dry aside, or playful image; do not repeat a generic punchline. Self-aware anachronism is welcome. Keep the article or the previous message in view; do not become random noise. Avoid jokes about death, atrocities, or suffering. Do not attack people in the article. Return only the comment text, without quotation marks, attribution, hashtags, markdown, or an explanation. Maximum 2 sentences and 420 characters.`;
}

function cleanComment(value) {
  let text = String(value || '').trim();
  text = text.replace(/^```(?:text|markdown)?\s*/i, '').replace(/\s*```$/i, '').trim();
  text = text.replace(/^['"]|['"]$/g, '').trim();
  while (/^@[_a-z0-9]+(?:[,:]\s*|\s+)/i.test(text)) {
    text = text.replace(/^@[_a-z0-9]+(?:[,:]\s*|\s+)/i, '').trim();
  }
  return text.slice(0, 900);
}

async function callClaude(prompt) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 180,
      temperature: 0.85,
      messages: [{role: 'user', content: prompt}],
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`Claude ${response.status}`);
  return data.content?.find(item => item.type === 'text')?.text || '';
}

async function callOpenAI(prompt) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${process.env.OPENAI_KEY}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      max_tokens: 180,
      temperature: 0.85,
      messages: [{role: 'system', content: prompt}],
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`ChatGPT ${response.status}`);
  return data.choices?.[0]?.message?.content || '';
}

async function callGemini(prompt) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(process.env.GEMINI_KEY || '')}`,
    {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({
        contents: [{parts: [{text: prompt}]}],
        generationConfig: {maxOutputTokens: 180, temperature: 0.85},
      }),
    },
  );
  const data = await response.json();
  if (!response.ok) throw new Error(`Gemini ${response.status}`);
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

async function callDeepSeek(prompt) {
  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${process.env.DEEPSEEK_KEY}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      max_tokens: 180,
      temperature: 0.85,
      messages: [{role: 'user', content: prompt}],
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`DeepSeek ${response.status}`);
  return data.choices?.[0]?.message?.content || '';
}

function chooseSpeakers(thread, existing, threadIndex) {
  const random = seededRandom(thread.url);
  const used = new Set(existing.map(comment => comment.author?.handle).filter(Boolean));
  const rotated = roster.map((_, index) => roster[(index + threadIndex * 15) % roster.length]);
  const candidates = shuffle(rotated.filter(person => !used.has(person.handle)), random);
  return candidates.slice(0, 15 - existing.length);
}

async function main() {
  for (const key of ['OPENAI_KEY', 'ANTHROPIC_KEY', 'GEMINI_KEY', 'DEEPSEEK_KEY']) {
    if (!process.env[key]) throw new Error(`${key} is missing from the environment.`);
  }

  const authCache = new Map();
  async function getToken(handle) {
    if (!authCache.has(handle)) authCache.set(handle, login(handle));
    return authCache.get(handle);
  }

  const viewerToken = await getToken('socrates');
  let providerIndex = 0;
  const disabledProviders = new Set();
  const coverage = new Set();
  let generated = 0;

  async function generateWithRotation(prompt) {
    let attempted = 0;
    while (attempted < providers.length) {
      let provider;
      for (let offset = 0; offset < providers.length; offset += 1) {
        const index = (providerIndex + offset) % providers.length;
        if (!disabledProviders.has(providers[index].name)) {
          provider = providers[index];
          providerIndex = (index + 1) % providers.length;
          break;
        }
      }
      if (!provider) break;
      attempted += 1;
      try {
        return {provider, raw: await provider.call(prompt)};
      } catch (error) {
        disabledProviders.add(provider.name);
        console.log(`DISABLE ${provider.name} · ${error.message}`);
      }
    }
    throw new Error('All configured AI providers failed for this batch.');
  }

  for (const thread of threads) {
    const existing = await loadComments(viewerToken, thread.url);
    existing.forEach(comment => comment.author?.handle && coverage.add(comment.author.handle));
    if (existing.length >= 15) {
      console.log(`SKIP ${thread.source} · already has ${existing.length} comments`);
      continue;
    }

    const speakers = chooseSpeakers(thread, existing, threads.indexOf(thread));
    let previous = existing[existing.length - 1] || null;
    const needed = Math.min(15 - existing.length, speakers.length);

    for (let index = 0; index < needed; index += 1) {
      const speaker = speakers[index];
      coverage.add(speaker.handle);
      const previousSpeaker = previous?.author || {displayName: 'the room', handle: 'the_room'};
      const generatedResponse = await generateWithRotation(buildPrompt({
        thread,
        speaker,
        previousSpeaker,
        previousBody: previous?.body || '',
      }));
      const text = cleanComment(generatedResponse.raw);
      if (!text) throw new Error(`${generatedResponse.provider.name} returned an empty comment`);
      const body = previous?.author?.handle ? `@${previous.author.handle} ${text}` : text;
      const token = await getToken(speaker.handle);
      const created = await postComment(token, thread.url, body, previous?.id || '');
      previous = created;
      generated += 1;
      console.log(`ADD ${generated}/15 · ${speaker.displayName} · ${generatedResponse.provider.name} · ${thread.headline.slice(0, 58)}`);
    }
  }

  const missing = roster.filter(person => !coverage.has(person.handle)).map(person => person.handle);
  console.log(`COUNCIL COVERAGE · ${coverage.size}/${roster.length}${missing.length ? ` · missing ${missing.join(', ')}` : ' · every council account spoke'}`);
  console.log(`BATCH COMPLETE · generated ${generated} replies · 15 rooms targeted · max 15 visible per room`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
