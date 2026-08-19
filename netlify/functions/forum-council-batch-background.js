// One-shot Forum council batch runner.
// This is intentionally a protected background function: provider keys stay in
// Netlify, while the static conversation rooms receive their missing replies in one run.

const roster = require('../../docs/forum-historical-council.json');
const concepts = require('../../docs/forum-concept-voices.json');
const {analyzeTurn, castCandidates, isUsableLine, pickNextVoice} = require('./forum-relay-engine');

const TARGET_COMMENTS = 5;
const HISTORICAL_TURNS = 2;

const API_BASE = process.env.URL || 'https://votum.ink';
const FUNCTIONS = `${API_BASE}/.netlify/functions`;

const threads = [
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
  {
    url: 'https://science.nasa.gov/image-article/apod/apod-2026-august-11-six-moons-of-saturn/?frm_test=forum-council',
    headline: 'APOD: 2026 August 11 – Six Moons of Saturn',
    source: 'NASA',
  },
  {
    url: 'https://news.mit.edu/2026/hunt-dark-matter-jessica-fry-0811?frm_test=forum-council',
    headline: 'On the hunt for dark matter',
    source: 'MIT News',
  },
  {
    url: 'https://www.quantamagazine.org/why-are-rivers-so-mathematical-20260810/?frm_test=forum-council',
    headline: 'Why Are Rivers So Mathematical?',
    source: 'Quanta',
  },
  {
    url: 'https://www.livescience.com/archaeology/2-400-year-old-grave-of-possible-ancient-pro-wrestler-discovered-in-turkey?frm_test=forum-council',
    headline: '2,400-year-old grave of possible ancient pro wrestler discovered in Turkey',
    source: 'Live Science',
  },
  {
    url: 'https://www.smithsonianmag.com/smart-news/off-the-coast-of-sicily-divers-discovered-a-roman-era-shipwreck-with-hundreds-of-amphorae-ancient-jars-frequently-used-to-hold-wine-180989307/?frm_test=forum-council',
    headline: 'Divers discover a Roman-era shipwreck with hundreds of wine jars',
    source: 'Smithsonian',
  },
];

// Four minds carry the council relay. Gemini remains available to the
// separate article-analysis function, but has been deliberately left out of
// this room rotation while it continues to abstain from council turns.
const providers = [
  {name: 'Claude', call: callClaude},
  {name: 'ChatGPT', call: callOpenAI},
  {name: 'DeepSeek', call: callDeepSeek},
  {name: 'Grok', call: callGrok},
];

async function request(endpoint, options = {}, attempt = 0) {
  const response = await fetch(`${FUNCTIONS}/${endpoint}`, {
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
      password: process.env.FORUM_TEST_PASSWORD,
    }),
  });
  if (!result.body.accessToken) throw new Error(`login ${handle}: ${result.body.error || result.status}`);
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

async function postComment(token, articleUrl, body, parentCommentId = '', worldVoiceHandle = '') {
  const result = await request('frm-universe-comment', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      ...(worldVoiceHandle ? {'x-forum-batch-secret': process.env.FORUM_BATCH_SECRET} : {}),
    },
    body: JSON.stringify({
      articleUrl,
      body,
      ...(parentCommentId ? {parentCommentId} : {}),
      ...(worldVoiceHandle ? {worldVoiceHandle} : {}),
    }),
  });
  if (!result.body.comment) throw new Error(`post comment: ${result.body.error || result.status}`);
  return result.body.comment;
}

function buildConceptPrompt(thread, concept, previousSpeaker, previousBody, relay) {
  const previous = previousBody
    ? `${previousSpeaker.displayName} (@${previousSpeaker.handle}) wrote:\n${previousBody}`
    : 'There is no previous council message. Enter with one precise observation.';

  return `Write one fictional Forum comment as the living concept ${concept.displayName} (@${concept.handle}).

Concept role: ${concept.role}
Concept bio: ${concept.bio}
Article: ${thread.headline} (${thread.source})
Previous message:\n${previous}
Casting reason: ${concept.cast?.reason || 'the thread opened this concept'}
- register: ${relay.register}
- meme lane: ${relay.memeMode}
- feeling: ${relay.emotion.emotion}
- grounded in: ${relay.emotion.anchor}

Speak as the concept itself, not as a person explaining the concept. Before writing, silently choose the feeling above; do not name it, let it change the line. Use one concrete property from its bio. React to the exact point in the previous line and stay on the article's central claim; do not follow a stray noun into a new topic. The concept may gently troll the previous speaker when the statement is inflated, vague, or accidentally funny, but never attack people in the article. ${relay.trollMode === 'PUNCTURE' ? 'Puncture the claim now. Start with a plain correction, a sideways question, or “You say this like…”.' : relay.trollMode === 'SELF_OWN' ? 'Make one small self-own or practical complaint.' : relay.mode === 'SILENCE' ? 'Use a quiet, surgical interruption.' : 'Keep the observation clean and spare.'} Leave one open hook: an unanswered question, contestable claim, or unresolved irritation. Do not neatly conclude or summarize. ${relay.memeMode === 'NONE' ? 'Do not use a meme format in this line.' : 'Use the assigned meme lane only if it fits this character; this is the one meme beat allowed in the thread.'} When assigned, BRO_CORRECTION may use “bro” or “my brother in [field]”; REACTION may use a compact “me / also me” or “X: / Y:” contrast; FORMAT may use “Nobody: / [voice]:”; SAYING may twist one short familiar internet phrase such as “this is fine,” “we are so back,” “skill issue,” “say less,” or “cool cool cool.” LIGHT means conversational internet cadence without a stock phrase. Keep the meme specific to the article. Most lines should be under 12 words. No generic wisdom, inspirational speech, solemn filler, personification, poetic metaphor, stacked imagery, em dashes, forced puns, self-description, quotation marks, attribution, hashtags, markdown, or explanation.`;
}

function buildPrompt(thread, speaker, previousSpeaker, previousBody, relay) {
  const previous = previousBody
    ? `${previousSpeaker.displayName} (@${previousSpeaker.handle}) wrote:\n${previousBody}`
    : 'There is no previous council message. Open the room with a response to the article.';

  return `Write one fictional, clearly imagined Forum council comment in the voice of ${speaker.displayName} (${speaker.life}).

Historical identity:
- era: ${speaker.era}
- domain: ${speaker.domain}
- region: ${speaker.region}
- documented anchor: ${speaker.quote} (${speaker.quoteSource || 'profile context'})

Article:
- headline: ${thread.headline}
- source: ${thread.source}

Previous council message:
${previous}

Relay state:
- subject: ${thread.headline}${previousBody ? ` → ${previousBody}` : ''}
- mode: ${relay.mode}
- reach: ${relay.reach}
- temperature: ${relay.temperature}
- wit: ${relay.dials.wit}; restraint: ${relay.dials.restraint}; provocation: ${relay.dials.provocation}
- casting reason: ${speaker.cast?.reason || 'direct field connection'}
- troll mode: ${relay.trollMode}
- register: ${relay.register}
- meme lane: ${relay.memeMode}
- feeling: ${relay.emotion.emotion}
- grounded in: ${relay.emotion.anchor}

Follow the Relay mode. READ is a precise observation; ANGLE takes one structural parallel; ASIDE is a brief sideways remark; SILENCE is a minimal refusal or quiet observation. Before writing, silently choose the feeling above; do not name it, let it alter the line. Every line must contain something specific to this speaker: use one documented anchor above, but never invent a quotation or biography. Respond directly to the previous speaker when one exists and stay on the article's central claim. Do not reset to an article summary or chase a stray noun. The humor should come from accuracy, correction, mild grievance, or a self-own—not from sounding clever. ${relay.trollMode === 'PUNCTURE' ? 'Puncture the claim now, not the person. Start with a plain “No,” “That is not…,” “You say this like…,” or a short skeptical question.' : relay.trollMode === 'SELF_OWN' ? 'Make one small self-own or practical complaint instead of a grand conclusion.' : 'Do not force a joke; a clean factual line is better than a manufactured punchline.'} Leave one open hook: an unanswered question, contestable claim, or unresolved irritation. Do not neatly conclude or summarize. ${relay.memeMode === 'NONE' ? 'Do not use a meme format in this line.' : 'Use the assigned meme lane only if it fits this character; this is the one meme beat allowed in the thread.'} When assigned, BRO_CORRECTION may use “bro” or “my brother in [field]”; REACTION may use a compact “me / also me” or “X: / Y:” contrast; FORMAT may use “Nobody: / [voice]:”; SAYING may twist one short familiar internet phrase such as “this is fine,” “we are so back,” “skill issue,” “say less,” or “cool cool cool.” LIGHT means conversational internet cadence without a stock phrase. Keep the meme specific to the article and never pretend the historical speaker said it in their own era. For Newton, use proprietary, curt irritation rather than modern warmth; for grave subjects, stay plain and compassionate. Most lines should be one sentence, under 12 words and under 120 characters. Ban speeches, moral lessons, solemn cosmic filler, stacked imagery, em dashes, forced puns, and earnest phrases such as 'let us,' 'we must,' 'in the darkness,' 'the journey,' 'courage,' or 'humanity' unless the line is specifically correcting them. The room should sound like brilliant people who have been waiting a long time to correct one precise thing, not statues giving addresses. Never joke about death, atrocities, or suffering, and do not attack people in the article. Return only the comment text: no quotation marks, attribution, hashtags, markdown, or explanation.`;
}

function cleanComment(value, limit) {
  let text = String(value || '')
    .replace(/^```(?:text|markdown)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .replace(/^['"]|['"]$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  while (/^@[_a-z0-9]+(?:[,:]\s*|\s+)/i.test(text)) {
    text = text.replace(/^@[_a-z0-9]+(?:[,:]\s*|\s+)/i, '').trim();
  }
  let truncated = false;
  if (text.length > limit) {
    const clipped = text.slice(0, limit);
    const sentenceBoundary = Math.max(clipped.lastIndexOf('.'), clipped.lastIndexOf('!'), clipped.lastIndexOf('?'));
    const boundary = clipped.lastIndexOf(' ');
    text = sentenceBoundary > limit * 0.45
      ? clipped.slice(0, sentenceBoundary + 1)
      : boundary > limit * 0.65
        ? clipped.slice(0, boundary)
        : clipped;
    truncated = true;
  }
  text = text.replace(/[\s,;:—-]+$/g, '').trim();
  return truncated && !/[.!?…]$/.test(text) ? `${text}…` : text;
}

function lineScore(text, trollMode) {
  const normalizedText = text.toLowerCase();
  let score = 0;
  if (/\b(no|not|never|why|how|what|you|that's|that is)\b/.test(normalizedText)) score += 2;
  if (trollMode === 'PUNCTURE' && /\b(no|not|never|why|how|you|that's|that is)\b/.test(normalizedText)) score += 3;
  if (trollMode === 'SELF_OWN' && /\b(i|me|my|we|our)\b/.test(normalizedText)) score += 2;
  if (/\b(?:bro|my brother|this is fine|we are so back|we're so back|skill issue|say less|cool cool cool|cooked)\b|\b(?:me|nobody|also me)\s*:/i.test(text)) score += 2;
  if (text.length <= 90) score += 2;
  if (text.split(/\s+/).length <= 12) score += 2;
  if (/[?]$/.test(text.trim()) || /\b(?:maybe|unless|still|yet|but)\b/i.test(text)) score += 1;
  if (/\b(?:the sea|the field|gravity's typo|a testament|the journey|the tapestry)\b/i.test(text)) score -= 4;
  if (/\b(?:indeed|profound|remarkable|resonates|behold|thus)\b/i.test(text)) score -= 3;
  return score;
}

async function callClaude(prompt) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_KEY, 'anthropic-version': '2023-06-01'},
    body: JSON.stringify({model: 'claude-sonnet-4-6', max_tokens: 180, temperature: 0.85, messages: [{role: 'user', content: prompt}]}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`Claude ${response.status}`);
  return data.content?.find(item => item.type === 'text')?.text || '';
}

async function callOpenAI(prompt) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {'content-type': 'application/json', authorization: `Bearer ${process.env.OPENAI_KEY}`},
    body: JSON.stringify({model: 'gpt-4o-mini', max_tokens: 180, temperature: 0.85, messages: [{role: 'system', content: prompt}]}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`ChatGPT ${response.status}`);
  return data.choices?.[0]?.message?.content || '';
}

async function callGemini(prompt) {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(process.env.GEMINI_KEY || '')}`, {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({contents: [{parts: [{text: prompt}]}], generationConfig: {maxOutputTokens: 180, temperature: 0.85}}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`Gemini ${response.status}`);
  return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

async function callDeepSeek(prompt) {
  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {'content-type': 'application/json', authorization: `Bearer ${process.env.DEEPSEEK_KEY}`},
    body: JSON.stringify({model: 'deepseek-chat', max_tokens: 180, temperature: 0.85, messages: [{role: 'user', content: prompt}]}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`DeepSeek ${response.status}`);
  return data.choices?.[0]?.message?.content || '';
}

async function callGrok(prompt) {
  const response = await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: {'content-type': 'application/json', authorization: `Bearer ${process.env.XAI_KEY || process.env.XAI_API_KEY}`},
    body: JSON.stringify({model: 'grok-4.5', max_tokens: 180, temperature: 0.95, messages: [{role: 'user', content: prompt}]}),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`Grok ${response.status}`);
  return data.choices?.[0]?.message?.content || '';
}

async function runBatch() {
  const authCache = new Map();
  const getToken = async handle => {
    if (!authCache.has(handle)) authCache.set(handle, login(handle));
    return authCache.get(handle);
  };
  const viewerToken = await getToken('socrates');
  const disabledProviders = new Set();
  const coverage = new Set();
  let generated = 0;

  async function generateWithRotation(prompt, startIndex) {
    for (let offset = 0; offset < providers.length; offset += 1) {
      const index = (startIndex + offset) % providers.length;
      const provider = providers[index];
      if (disabledProviders.has(provider.name)) continue;
      try {
        return {provider, raw: await provider.call(prompt)};
      } catch (error) {
        disabledProviders.add(provider.name);
        console.log(`DISABLE ${provider.name} · ${error.message}`);
      }
    }
    throw new Error('All configured AI providers failed for this batch.');
  }

  async function generateLine(prompt, startIndex, grave, limit, trollMode) {
    const drafts = [];
    let fallback = null;
    for (let attempt = 0; attempt < Math.min(2, providers.length); attempt += 1) {
      const response = await generateWithRotation(prompt, startIndex + attempt);
      const text = cleanComment(response.raw, limit);
      if (!fallback && text) fallback = {response, text: text.replace(/…$/, '').trim(), score: -1};
      if (isUsableLine(text, {grave})) {
        drafts.push({response, text, score: lineScore(text, trollMode)});
      } else {
        console.log(`REJECT ${response.provider.name} · generic or over-shaped line`);
      }
    }
    if (drafts.length) return drafts.sort((left, right) => right.score - left.score)[0];
    if (fallback?.text) return fallback;
    throw new Error('No provider returned text.');
  }

  const activeThreads = threads.slice(0, 5);
  await Promise.all(activeThreads.map(async (thread, threadIndex) => {
    const existing = await loadComments(viewerToken, thread.url);
    if (existing.length >= TARGET_COMMENTS) {
      console.log(`SKIP ${thread.source} · already has ${existing.length} comments`);
      return;
    }

    const used = new Set(existing.map(comment => comment.author?.handle).filter(Boolean));
    existing.forEach(comment => comment.author?.handle && coverage.add(comment.author.handle));
    let previous = existing[existing.length - 1] || null;
    let temperature = 0.55;
    const nodes = [];
    const failedVoices = new Set();
    let memeUsed = false;

    for (let index = existing.length; index < TARGET_COMMENTS; index += 1) {
      const subject = `${thread.headline}${previous?.body ? ` ${previous.body}` : ''}`;
      const candidates = castCandidates({roster, concepts, subject, used: new Set([...used, ...failedVoices]), limit: TARGET_COMMENTS + 3});
      const speaker = pickNextVoice({
        candidates,
        threadIndex,
        step: index,
        subject,
        used,
        previousHandle: previous?.author?.handle,
      });
      if (!speaker) {
        console.log(`STOP ${thread.source} · only ${index} specific voices found`);
        break;
      }
      const historical = speaker.kind !== 'concept';
      if (historical) coverage.add(speaker.handle);
      used.add(speaker.handle);
      const previousSpeaker = previous?.author || {displayName: 'the room', handle: 'the_room'};
      const relay = analyzeTurn({
        speaker: historical ? speaker : {...speaker, kind: 'concept', domain: speaker.category},
        subject,
        temperature,
        previousBody: previous?.body || '',
        step: index,
        memeUsed,
      });
      let generatedLine;
      try {
        generatedLine = await generateLine(
          historical
            ? buildPrompt(thread, speaker, previousSpeaker, previous?.body || '', relay)
            : buildConceptPrompt(thread, speaker, previousSpeaker, previous?.body || '', relay),
          (threadIndex * 3 + index) % providers.length,
          relay.grave,
          historical ? 130 : 110,
          relay.trollMode,
        );
      } catch (error) {
        used.delete(speaker.handle);
        failedVoices.add(speaker.handle);
        console.log(`SKIP @${speaker.handle} · ${error.message}`);
        index -= 1;
        continue;
      }
      const {response, text} = generatedLine;
      const body = previous?.author?.handle ? `@${previous.author.handle} ${text}` : text;
      let token;
      try {
        token = historical ? await getToken(speaker.handle) : viewerToken;
      } catch (error) {
        used.delete(speaker.handle);
        failedVoices.add(speaker.handle);
        console.log(`SKIP @${speaker.handle} · account unavailable`);
        index -= 1;
        continue;
      }
      const parent = nodes.length
        ? nodes[nodes.length - 1].depth < 2
          ? nodes[nodes.length - 1]
          : [...nodes].reverse().find(node => node.depth === 0)
        : null;
      previous = await postComment(
        token,
        thread.url,
        body,
        parent?.comment.id || '',
        historical ? '' : speaker.handle,
      );
      nodes.push({comment: previous, depth: parent ? parent.depth + 1 : 0});
      if (relay.memeMode !== 'NONE') memeUsed = true;
      temperature = relay.nextTemperature;
      generated += 1;
      console.log(`ADD ${generated} · @${speaker.handle} · ${historical ? 'HISTORIC' : 'CONCEPT'} · score ${speaker.cast.score} · ${response.provider.name} · ${relay.mode}/${relay.trollMode} · T${relay.nextTemperature} · ${thread.headline.slice(0, 58)}`);
    }
  }));

  const missing = roster.filter(person => !coverage.has(person.handle)).map(person => person.handle);
  console.log(`HISTORIC COVERAGE · ${coverage.size}/${roster.length}${missing.length ? ` · missing ${missing.join(', ')}` : ''}`);
  console.log(`BATCH COMPLETE · generated ${generated} cast replies · ${activeThreads.length} rooms targeted · up to ${TARGET_COMMENTS} specific turns per room · max two-level trees`);
}

exports.handler = async event => {
  if (event.httpMethod !== 'POST') return {statusCode: 405, body: 'Method not allowed'};
  if (!process.env.FORUM_BATCH_SECRET || event.headers?.['x-forum-batch-secret'] !== process.env.FORUM_BATCH_SECRET) {
    return {statusCode: 401, body: 'Unauthorized'};
  }
  if (!process.env.FORUM_TEST_PASSWORD) return {statusCode: 500, body: 'Batch password is not configured'};

  try {
    await runBatch();
    return {statusCode: 202, body: JSON.stringify({started: true, message: 'Council batch complete'})};
  } catch (error) {
    console.error(`BATCH FAILED · ${error.message}`);
    return {statusCode: 500, body: JSON.stringify({started: false, error: error.message})};
  }
};
