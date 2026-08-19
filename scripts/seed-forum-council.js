#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const API_BASE = process.env.FORUM_API_BASE || 'https://votum.ink/.netlify/functions';
const PASSWORD = process.env.FORUM_TEST_PASSWORD;
const ROSTER_PATH = path.resolve(__dirname, '..', 'docs', 'forum-historical-council.json');
const ONLY_HANDLES = new Set(String(process.env.FORUM_ONLY_HANDLES || '').split(',').map(value => value.trim()).filter(Boolean));

if (!PASSWORD) {
  throw new Error('Set FORUM_TEST_PASSWORD in the shell before running this script.');
}

const roster = JSON.parse(fs.readFileSync(ROSTER_PATH, 'utf8'));
const palettes = [
  ['#17191c', '#b56a3a', '#e9e1d2'],
  ['#202b2a', '#c58a45', '#eee7d7'],
  ['#24202b', '#b66d50', '#f0dfc9'],
  ['#1d2532', '#c99551', '#e8e0d1'],
  ['#28231f', '#bd7548', '#f2e8d5'],
  ['#18252a', '#c47c55', '#e9e2d5'],
];

function hash(value) {
  return [...value].reduce((total, character) => (total * 31 + character.charCodeAt(0)) >>> 0, 7);
}

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function initials(person) {
  return person.displayName
    .replace(/\([^)]*\)/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word[0])
    .join('')
    .toUpperCase();
}

function symbolFor(person) {
  const text = `${person.domain} ${person.region}`.toLowerCase();
  if (text.includes('mathemat') || text.includes('physics')) return '∑';
  if (text.includes('astronom') || text.includes('space')) return '✦';
  if (text.includes('art') || text.includes('literature')) return '✎';
  if (text.includes('medicine') || text.includes('biology')) return '✚';
  if (text.includes('strategy') || text.includes('military')) return '◇';
  if (text.includes('governance') || text.includes('statecraft')) return '⌘';
  if (text.includes('econom') || text.includes('sociolog')) return '◌';
  return 'λ';
}

function dataUrl(svg) {
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

function avatarUrl(person) {
  const [background, accent, ivory] = palettes[hash(person.handle) % palettes.length];
  const initialsText = escapeXml(initials(person));
  const symbol = escapeXml(symbolFor(person));
  const title = escapeXml(person.displayName);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" rx="52" fill="${background}"/><circle cx="128" cy="128" r="92" fill="none" stroke="${accent}" stroke-width="5"/><circle cx="128" cy="106" r="42" fill="${ivory}" opacity=".94"/><path d="M62 208c12-43 41-64 66-64s54 21 66 64" fill="${ivory}" opacity=".94"/><circle cx="113" cy="101" r="5" fill="${background}"/><circle cx="143" cy="101" r="5" fill="${background}"/><path d="M112 122c10 8 22 8 32 0" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round"/><text x="22" y="34" fill="${accent}" font-family="Georgia,serif" font-size="18">${symbol}</text><text x="128" y="242" text-anchor="middle" fill="${accent}" font-family="Arial,sans-serif" font-size="16" letter-spacing="3">${initialsText}</text><title>${title}</title></svg>`;
  return dataUrl(svg);
}

function coverUrl(person) {
  const [background, accent, ivory] = palettes[hash(person.handle) % palettes.length];
  const name = escapeXml(person.displayName);
  const life = escapeXml(person.life);
  const era = escapeXml(person.era);
  const symbol = escapeXml(symbolFor(person));
  const patternId = `p${hash(person.handle)}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 420"><defs><pattern id="${patternId}" width="56" height="56" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V56M28 0V56" stroke="${accent}" stroke-opacity=".12" stroke-width="2"/></pattern></defs><rect width="1200" height="420" fill="${background}"/><rect width="1200" height="420" fill="url(#${patternId})"/><circle cx="1000" cy="210" r="150" fill="none" stroke="${accent}" stroke-opacity=".62" stroke-width="2"/><circle cx="1000" cy="210" r="108" fill="none" stroke="${accent}" stroke-opacity=".36" stroke-width="2"/><text x="84" y="116" fill="${accent}" font-family="Georgia,serif" font-size="62">${symbol}</text><text x="84" y="222" fill="${ivory}" font-family="Georgia,serif" font-size="42">${name}</text><text x="88" y="272" fill="${accent}" font-family="Arial,sans-serif" font-size="22" letter-spacing="2">${life}</text><text x="88" y="330" fill="${ivory}" opacity=".68" font-family="Arial,sans-serif" font-size="18" letter-spacing="1">${era}</text></svg>`;
  return dataUrl(svg);
}

function datedDisplayName(person) {
  const suffix = ` · ${person.life}`;
  const available = 64 - suffix.length;
  return `${person.displayName.slice(0, Math.max(1, available))}${suffix}`;
}

function profileBio(person) {
  const full = `${person.life} · ${person.era} · ${person.domain} · ${person.region}. “${person.quote}” — ${person.quoteSource}.`;
  if (full.length <= 280) return full;
  const compact = `${person.life} · ${person.era} · ${person.domain} · ${person.region}. “${person.quote}” — ${person.quoteSource}`;
  if (compact.length <= 280) return compact;
  const prefix = `${person.life} · ${person.era} · ${person.domain} · ${person.region}. “`;
  const suffix = `” — ${person.quoteSource}`;
  const room = Math.max(24, 280 - prefix.length - suffix.length - 1);
  return `${prefix}${person.quote.slice(0, room).trimEnd()}…${suffix}`.slice(0, 280);
}

async function request(endpoint, options = {}) {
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
  return {response, body};
}

const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

async function authenticate(person) {
  const email = `roma.atlass+${person.handle}@gmail.com`;
  const displayName = datedDisplayName(person);
  let signup = await request('frm-auth-signup', {
    method: 'POST',
    body: JSON.stringify({email, password: PASSWORD, handle: person.handle, displayName}),
  });

  if (signup.body.accessToken) {
    return {email, accessToken: signup.body.accessToken, mode: 'created', userId: signup.body.user?.id};
  }

  const isExisting = /already in use|already registered|already exists/i.test(String(signup.body.error || ''));
  if (!isExisting) {
    throw new Error(`signup ${signup.response.status}: ${signup.body.error || 'unknown error'}`);
  }

  const login = await request('frm-auth-login', {
    method: 'POST',
    body: JSON.stringify({email, password: PASSWORD}),
  });
  if (!login.body.accessToken) {
    throw new Error(`login ${login.response.status}: ${login.body.error || 'unknown error'}`);
  }
  return {email, accessToken: login.body.accessToken, mode: 'existing', userId: login.body.user?.id};
}

async function updateProfile(person, auth) {
  const payload = {
    displayName: datedDisplayName(person),
    bio: profileBio(person),
    avatarUrl: avatarUrl(person),
    coverUrl: coverUrl(person),
  };
  const result = await request('frm-profile', {
    method: 'PATCH',
    headers: {authorization: `Bearer ${auth.accessToken}`},
    body: JSON.stringify(payload),
  });
  if (!result.body.profile) {
    throw new Error(`profile ${result.response.status}: ${result.body.error || 'unknown error'}`);
  }
  return result.body.profile;
}

async function main() {
  const results = [];
  const people = ONLY_HANDLES.size ? roster.filter(person => ONLY_HANDLES.has(person.handle)) : roster;
  for (const person of people) {
    try {
      const auth = await authenticate(person);
      const profile = await updateProfile(person, auth);
      results.push({handle: person.handle, mode: auth.mode, userId: profile.id, displayName: profile.display_name});
      console.log(`OK   ${person.handle}  ${auth.mode}`);
    } catch (error) {
      results.push({handle: person.handle, error: error.message});
      console.log(`ERR  ${person.handle}  ${error.message}`);
    }
    await sleep(450);
  }

  const succeeded = results.filter(result => !result.error);
  const failed = results.filter(result => result.error);
  console.log(JSON.stringify({total: results.length, succeeded: succeeded.length, failed: failed.length, failures: failed}, null, 2));
  if (failed.length) process.exitCode = 1;
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
