// The Relay: deterministic voice selection and temperature for Forum rooms.
// The generated text remains fictional; this module only decides who can
// reach the subject, which mode they use, and how far the room has drifted.

const TIMELESS_TERMS = [
  'power',
  'ambition',
  'justice',
  'truth',
  'love',
  'fear',
  'money',
  'crowd',
  'human',
  'humanity',
  'vanity',
  'risk',
  'war',
  'peace',
  'death',
  'life',
  'choice',
  'knowledge',
  'ignorance',
];

const GRAVE_TERMS = [
  'killed',
  'murder',
  'massacre',
  'atrocity',
  'genocide',
  'war crime',
  'dead',
  'death toll',
  'disaster',
  'earthquake',
  'famine',
  'hostage',
];

const DOMAIN_TERMS = {
  science: ['science', 'research', 'study', 'scientist', 'experiment', 'evidence'],
  physics: ['space', 'moon', 'rocket', 'nasa', 'orbit', 'energy', 'core', 'neutrino', 'fusion', 'gravity', 'power'],
  astronomy: ['space', 'moon', 'rocket', 'nasa', 'orbit', 'galaxy', 'galaxies', 'star', 'stars', 'telescope', 'cosmic', 'universe', 'apod', 'probe', 'rover'],
  biology: ['life', 'species', 'evolution', 'organism', 'extremophile', 'animal', 'plant', 'ecology'],
  chemistry: ['chemical', 'chemistry', 'molecule', 'molecular', 'material', 'elements'],
  medicine: ['health', 'work', 'energy', 'motivation', 'break', 'brain', 'sleep', 'fatigue', 'body'],
  environment: ['climate', 'ice', 'arctic', 'ocean', 'sea', 'water', 'heat', 'canal', 'river', 'flood', 'weather', 'ecology', 'environment'],
  engineering: ['engineering', 'engineer', 'geoengineering', 'design', 'structure', 'arch', 'arches', 'build', 'machine', 'power', 'system'],
  computing: ['ai', 'algorithm', 'computer', 'computing', 'machine', 'digital', 'peer review', 'preprint', 'tool'],
  mathematics: ['number', 'geometry', 'pattern', 'model', 'measure', 'mathematics', 'pair', 'pairs', 'structure'],
  strategy: ['strategy', 'power', 'state', 'war', 'mission', 'competition', 'race'],
  philosophy: ['truth', 'knowledge', 'mind', 'virtue', 'justice', 'meaning', 'ignorance', 'soul'],
  literature: ['story', 'language', 'poem', 'word', 'rhyme', 'theater', 'literature'],
  art: ['image', 'art', 'beauty', 'design', 'form', 'picture'],
  history: ['history', 'ancient', 'old', 'roman', 'archaeology', 'grave', 'past'],
  governance: ['policy', 'government', 'public', 'society', 'law', 'people'],
};

const DOMAIN_FAMILY_ALIASES = {
  astronomy: ['astronomy', 'cosmology'],
  biology: ['biology', 'anatomy', 'evolution', 'marine biology', 'natural history', 'ecology'],
  chemistry: ['chemistry'],
  computing: ['computing', 'computer science', 'logic'],
  engineering: ['engineering', 'invention'],
  environment: ['ecology', 'marine biology', 'natural history'],
  governance: ['governance', 'statecraft', 'civic', 'political', 'government'],
  history: ['history', 'natural history'],
  mathematics: ['mathematics', 'logic'],
  medicine: ['medicine', 'anatomy'],
  philosophy: ['philosophy', 'ethics', 'epistemology'],
  physics: ['physics', 'cosmology', 'electromagnetism'],
  strategy: ['strategy', 'military'],
};

const DOMAIN_SIGNATURE_TERMS = {
  astronomy: ['galaxy', 'galaxies', 'moon', 'orbit', 'telescope', 'star', 'stars', 'cosmic', 'universe', 'apod', 'probe', 'rover', 'voyager'],
  biology: ['life', 'species', 'evolution', 'organism', 'extremophile', 'animal', 'plant'],
  chemistry: ['chemical', 'molecule', 'molecular', 'material', 'elements'],
  computing: ['ai', 'algorithm', 'computer', 'computing', 'digital', 'peer review', 'preprint', 'tool'],
  engineering: ['engineering', 'engineer', 'geoengineering', 'design', 'structure', 'arch', 'arches', 'build', 'machine', 'system'],
  environment: ['climate', 'ice', 'arctic', 'ocean', 'sea', 'water', 'heat', 'canal', 'river', 'flood', 'weather'],
  history: ['history', 'ancient', 'roman', 'archaeology', 'grave'],
  mathematics: ['number', 'geometry', 'mathematics', 'model', 'measure'],
  medicine: ['health', 'work', 'motivation', 'break', 'brain', 'sleep', 'fatigue', 'body'],
  physics: ['core', 'neutrino', 'fusion', 'gravity', 'electromagnetism'],
  strategy: ['strategy', 'war', 'mission', 'competition', 'race'],
};

// Concepts are not a general-purpose chorus. They only enter when the story
// or the growing thread has actually opened their door. Keep this list narrow:
// broad synonyms turn the hard gate back into the old word-association relay.
const CONCEPT_ALIASES = {
  time: ['time', 'year', 'years', 'age', 'duration', 'orbit', 'schedule', 'waiting'],
  ethos: ['ethos', 'character', 'principle', 'principles', 'conduct', 'legacy'],
  silence: ['silence', 'silent', 'quiet', 'quietly', 'mute', 'speechless'],
  sarcasm: ['sarcasm', 'sarcastic', 'irony', 'ironic', 'troll', 'trolling'],
  truth: ['truth', 'true', 'fact', 'facts', 'evidence', 'claim', 'claims', 'false'],
  rhyme: ['rhyme', 'poem', 'poetry', 'verse', 'rhythm', 'pattern'],
  question_mark: ['question', 'questions', 'why', 'how', 'whether', 'should', 'could', '?'],
  curiosity_rover: ['curiosity', 'rover', 'mars', 'martian', 'exploration', 'explore', 'dust', 'wheel', 'probe'],
  grass: ['grass', 'green', 'greener', 'pasture', 'field', 'fields', 'plant', 'plants'],
  mirror: ['mirror', 'mirrors', 'reflection', 'reflect', 'symmetry', 'image', 'same'],
  window: ['window', 'windows', 'view', 'perspective', 'light', 'shadow', 'see', 'look'],
  battery: ['battery', 'batteries', 'power', 'energy', 'charge', 'electric', 'voltage'],
  frying_pan: ['pan', 'pans', 'heat', 'cook', 'cooking', 'burn', 'oil', 'kitchen', 'fire'],
  archive: ['archive', 'archives', 'record', 'records', 'history', 'past', 'remember', 'evidence'],
  love: ['love', 'care', 'connection', 'together', 'affection'],
};

const POMPOUS_TERMS = [
  'we must',
  'let us',
  'humanity',
  'the journey',
  'in the darkness',
  'profound',
  'remarkable testament',
  'at the dawn',
  'the tapestry',
];

const EMOTION_PROFILES = {
  newton: {emotion: 'proprietary', anchor: 'his long, bitter calculus-priority dispute with Leibniz'},
  galileo: {emotion: 'envy with an edge of warning', anchor: 'his forced recantation and nine years under house arrest'},
  question_mark: {emotion: 'genuinely tired', anchor: 'its job is to carry the unanswered weight of a sentence'},
  silence: {emotion: 'grief with embarrassment', anchor: 'it speaks only when the room has already said too much'},
  rachel_carson: {emotion: 'protective concern', anchor: 'her work on ecological interdependence and unintended harm'},
  charles_darwin: {emotion: 'patient curiosity', anchor: 'his attention to adaptation, variation, and slow consequence'},
  nikola_tesla: {emotion: 'old resentment', anchor: 'his battles over credit, funding, and practical control of inventions'},
  marie_curie: {emotion: 'exacting impatience', anchor: 'her insistence on measurement and the cost of working with radioactive materials'},
  stephen_hawking: {emotion: 'calm defiance', anchor: 'his life of doing precise work under severe physical constraint'},
  william_shakespeare: {emotion: 'delighted suspicion', anchor: 'his habit of turning human certainty into dramatic trouble'},
  mark_twain: {emotion: 'amused contempt', anchor: 'his satire of respectable people taking themselves too seriously'},
  oscar_wilde: {emotion: 'ornamental irritation', anchor: 'his taste for exposing social vanity with a polished insult'},
  diogenes: {emotion: 'unimpressed freedom', anchor: 'his refusal to flatter power or convention'},
  aristotle: {emotion: 'methodical concern', anchor: 'his habit of classifying causes before making a conclusion'},
  socrates: {emotion: 'inviting suspicion', anchor: 'his practice of asking the question that exposes false certainty'},
  ada_lovelace: {emotion: 'playful precision', anchor: 'her distinction between calculation and what a machine can originate'},
  frying_pan: {emotion: 'practical annoyance', anchor: 'its worldview begins with heat, timing, and consequences'},
  battery: {emotion: 'financially tired', anchor: 'everything is ultimately a question of charge and remaining capacity'},
  grass: {emotion: 'cliche fatigue', anchor: 'it has heard every inspirational speech about being greener'},
  time: {emotion: 'patient neglect', anchor: 'it keeps counting while everyone else forgets to check'},
};

const MEME_VOICES = new Set([
  'question_mark',
  'mark_twain',
  'oscar_wilde',
  'diogenes',
  'william_shakespeare',
  'voltaire',
  'dorothy_parker',
  'frying_pan',
  'battery',
  'grass',
  'sarcasm',
  'rhyme',
]);

const DIALS = {
  diogenes: {wit: 0.9, restraint: 0.1, provocation: 1},
  oscar_wilde: {wit: 1, restraint: 0.3, provocation: 0.7},
  marcus_aurelius: {wit: 0.3, restraint: 0.9, provocation: 0.1},
  mark_twain: {wit: 0.95, restraint: 0.4, provocation: 0.5},
  friedrich_nietzsche: {wit: 0.7, restraint: 0.2, provocation: 0.95},
  newton: {wit: 0.1, restraint: 0.8, provocation: 0.6},
  confucius: {wit: 0.4, restraint: 0.95, provocation: 0.05},
  dorothy_parker: {wit: 1, restraint: 0.1, provocation: 0.9},
};

function hash(value) {
  let result = 2166136261;
  for (const character of String(value)) {
    result ^= character.charCodeAt(0);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function normalized(value) {
  return String(value || '').toLowerCase();
}

function hasTerm(text, term) {
  const normalizedTerm = normalized(term);
  if (normalizedTerm === '?') return text.includes('?');
  const escaped = normalizedTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`).test(text);
}

function countMatches(text, terms) {
  return terms.reduce((count, term) => count + (hasTerm(text, term) ? 1 : 0), 0);
}

function domainFamiliesFor(speaker) {
  const domain = normalized(speaker.domain);
  return Object.keys(DOMAIN_TERMS).filter(key => (DOMAIN_FAMILY_ALIASES[key] || [key]).some(alias => domain.includes(alias)));
}

function castScore(speaker, subject) {
  const text = normalized(subject);
  if (speaker.kind === 'concept') {
    const aliases = CONCEPT_ALIASES[speaker.handle] || [];
    const hits = aliases.filter(term => hasTerm(text, term));
    if (!hits.length) return {score: 0, reason: 'no direct noun or synonym in the thread'};
    const exactNoun = aliases.slice(0, 2).some(term => hasTerm(text, term));
    return {
      score: exactNoun ? 3 : 2,
      reason: `triggered by ${hits.slice(0, 2).join(' and ')}`,
    };
  }

  const families = domainFamiliesFor(speaker);
  const domainHits = families.flatMap(family => DOMAIN_TERMS[family].filter(term => hasTerm(text, term)));
  const signatureHits = families.flatMap(family => (DOMAIN_SIGNATURE_TERMS[family] || []).filter(term => hasTerm(text, term)));
  const quoteContext = normalized(`${speaker.quote || ''} ${speaker.quoteSource || ''}`);
  const contextHits = countMatches(text, quoteContext.split(/[^a-z0-9?]+/).filter(term => term.length > 3));
  if (signatureHits.length >= 2 || (signatureHits.length && domainHits.length > signatureHits.length)) {
    return {score: 3, reason: `article touches ${signatureHits.slice(0, 3).join(', ')}`};
  }
  if (signatureHits.length || domainHits.length || contextHits || (families.includes('philosophy') && countMatches(text, TIMELESS_TERMS))) {
    return {score: 2, reason: `structural connection through ${families[0] || 'the speaker’s field'}`};
  }
  return {score: 0, reason: 'reachable only by a generic vibe'};
}

function castCandidates({roster, concepts = [], subject, used = new Set(), limit = 8}) {
  return [...roster.map(person => ({...person, kind: 'historical'})), ...concepts.map(concept => ({...concept, kind: 'concept'}))]
    .filter(speaker => !used.has(speaker.handle))
    .map(speaker => ({...speaker, cast: castScore(speaker, subject)}))
    .filter(speaker => speaker.cast.score >= 2)
    .sort((left, right) => right.cast.score - left.cast.score || hash(`${subject}|${left.handle}`) - hash(`${subject}|${right.handle}`))
    .slice(0, limit);
}

function dialsFor(speaker) {
  if (speaker.kind === 'concept') {
    const role = normalized(speaker.role);
    return {
      wit: /sarcasm|cliche|pressure|rhyme|reflection/.test(role) ? 0.9 : 0.72,
      restraint: /silence|truth|archive|time/.test(role) ? 0.82 : 0.44,
      provocation: /question|sarcasm|truth|cliche/.test(role) ? 0.72 : 0.3,
    };
  }
  if (DIALS[speaker.handle]) return DIALS[speaker.handle];
  const domain = normalized(speaker.domain);
  const wit = /literature|art|theater|language/.test(domain) ? 0.75 : 0.48;
  const restraint = /philosophy|mathematics|science/.test(domain) ? 0.68 : 0.5;
  const provocation = /strategy|military|politics|statecraft/.test(domain) ? 0.62 : 0.38;
  return {wit, restraint, provocation};
}

function registerFor(speaker) {
  if (speaker.kind === 'concept') {
    if (/question|pressure/.test(normalized(speaker.role))) return 'one-line cross-examination';
    if (/sarcasm|cliche/.test(normalized(speaker.role))) return 'dry interruption';
    if (/object|fieldwork|energy/.test(normalized(speaker.category))) return 'practical complaint';
    return 'compressed observation';
  }
  const domain = normalized(speaker.domain);
  if (/satire|literature|theatre|aesthetics/.test(domain)) return 'dry social observation';
  if (/engineering|physics|chemistry|science|mathematics|computing/.test(domain)) return 'plain technical correction';
  if (/philosophy|ethics|epistemology/.test(domain)) return 'short skeptical question';
  if (/strategy|military|political|civic|governance/.test(domain)) return 'practical strategic correction';
  return 'specific, slightly put-upon observation';
}

function emotionFor(speaker) {
  if (EMOTION_PROFILES[speaker.handle]) return EMOTION_PROFILES[speaker.handle];
  if (speaker.kind === 'concept') {
    return {emotion: speaker.role?.replace(/_/g, ' ') || 'quiet attention', anchor: speaker.bio || 'the concept’s stated role'};
  }
  const domain = normalized(speaker.domain);
  if (/satire|literature|theatre/.test(domain)) return {emotion: 'amused suspicion', anchor: speaker.quote || speaker.domain};
  if (/science|physics|mathematics|engineering|chemistry/.test(domain)) return {emotion: 'exact irritation', anchor: speaker.quote || speaker.domain};
  if (/philosophy|ethics/.test(domain)) return {emotion: 'curious doubt', anchor: speaker.quote || speaker.domain};
  return {emotion: 'specific concern', anchor: speaker.quote || speaker.domain};
}

function reachFor(speaker, subject) {
  const text = normalized(subject);
  const domain = normalized(speaker.domain);
  const timeless = countMatches(text, TIMELESS_TERMS) ? 0.78 : 0.05;
  const domainFamily = Object.keys(DOMAIN_TERMS).find(key => domain.includes(key));
  const domainTerms = domainFamily ? DOMAIN_TERMS[domainFamily] : [];
  const domainReach = countMatches(text, domainTerms) ? 0.92 : 0.18;
  const analogous = /philosophy|literature|strategy|governance|statecraft|history|art/.test(domain) ? 0.6 : 0.35;
  return Math.max(timeless, Math.max(domainReach * 0.75, analogous));
}

function isGrave(subject) {
  const text = normalized(subject);
  return GRAVE_TERMS.some(term => text.includes(term));
}

function trollModeFor({subject, previousBody = '', step = 0}) {
  if (isGrave(subject)) return 'NONE';
  const text = normalized(previousBody);
  if (POMPOUS_TERMS.some(term => text.includes(term))) return 'PUNCTURE';
  if (step === 1) return 'PUNCTURE';
  if (step === 3) return 'SELF_OWN';
  const seed = hash(`${subject}|${previousBody}|${step}`) % 5;
  return seed === 0 ? 'PUNCTURE' : seed === 1 ? 'SELF_OWN' : 'NONE';
}

function memeModeFor({speaker, subject, step = 0, memeUsed = false}) {
  if (isGrave(subject)) return 'NONE';
  if (memeUsed || !MEME_VOICES.has(speaker.handle)) return 'NONE';
  if (step === 0) return 'LIGHT';
  const modes = ['BRO_CORRECTION', 'REACTION', 'FORMAT', 'SAYING'];
  return modes[(hash(`${subject}|${step}`) + step) % modes.length];
}

function modeFor({speaker, subject, temperature}) {
  if (isGrave(subject)) return dialsFor(speaker).restraint > 0.7 ? 'SILENCE' : 'READ';
  const reach = reachFor(speaker, subject);
  if (reach > 0.7) return 'READ';
  if (reach >= 0.35) return 'ANGLE';
  return 'ASIDE';
}

function nextTemperature({subject, temperature, mode}) {
  if (isGrave(subject)) return 0;
  const delta = {READ: -0.1, ANGLE: 0.1, ASIDE: 0.2, SILENCE: -0.05}[mode] || 0;
  return Math.max(0, Math.min(1, Number((temperature + delta).toFixed(2))));
}

function pickNextVoice({roster = [], candidates = [], threadIndex, step, subject, used, previousHandle}) {
  const pool = candidates.length ? candidates : roster;
  const available = pool.filter(person => !used.has(person.handle));
  if (!available.length) return null;

  const seed = hash(`${subject}|${previousHandle || ''}|${threadIndex}|${step}`);
  const preferredKind = step < 2 ? 'historical' : 'concept';
  const sameKind = available.filter(speaker => speaker.kind === preferredKind);
  const ranked = sameKind.length ? sameKind : available;
  return ranked[seed % ranked.length];
}

function analyzeTurn({speaker, subject, temperature, previousBody = '', step = 0, memeUsed = false}) {
  const reach = reachFor(speaker, subject);
  const mode = modeFor({speaker, subject, temperature});
  const dials = dialsFor(speaker);
  return {
    reach: Number(reach.toFixed(2)),
    mode,
    dials,
    temperature: Number(temperature.toFixed(2)),
    nextTemperature: nextTemperature({subject, temperature, mode}),
    grave: isGrave(subject),
    trollMode: trollModeFor({subject, previousBody, step}),
    register: registerFor(speaker),
    emotion: emotionFor(speaker),
    memeMode: memeModeFor({speaker, subject, step, memeUsed}),
  };
}

function isUsableLine(value, {grave = false} = {}) {
  const text = normalized(value);
  if (!text || text.length < 4) return false;
  if (/[—–]/.test(String(value))) return false;
  if (/…$/.test(String(value).trim())) return false;
  if (!grave && POMPOUS_TERMS.some(term => text.includes(term))) return false;
  if (!grave && /\b(?:is|are|was|were) but\b/.test(text)) return false;
  if (/^(interesting|exactly|indeed|well said|this is profound|as an ai)\b/.test(text)) return false;
  if (text.split(/[.!?]+/).filter(Boolean).length > 3) return false;
  return true;
}

module.exports = {
  analyzeTurn,
  castCandidates,
  castScore,
  dialsFor,
  hash,
  isGrave,
  modeFor,
  nextTemperature,
  pickNextVoice,
  reachFor,
  isUsableLine,
  trollModeFor,
  memeModeFor,
  emotionFor,
};
