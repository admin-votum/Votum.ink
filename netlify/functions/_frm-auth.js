const { createClient } = require('@supabase/supabase-js');

const WEB_ORIGINS = new Set([
  'https://frm.ink',
  'https://www.frm.ink',
  'http://localhost:19007',
  'http://localhost:19006',
  'http://localhost:19010',
]);

function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Supabase is not configured');
  return {url, key};
}

function getHeaders(event) {
  const requestedOrigin = event.headers?.origin || '';
  const origin = WEB_ORIGINS.has(requestedOrigin)
    ? requestedOrigin
    : 'https://frm.ink';

  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Content-Type': 'application/json',
    Vary: 'Origin',
  };
}

function json(event, statusCode, body) {
  return {statusCode, headers: getHeaders(event), body: JSON.stringify(body)};
}

function options(event) {
  return event.httpMethod === 'OPTIONS' ? {statusCode: 204, headers: getHeaders(event), body: ''} : null;
}

function getBearerToken(event) {
  const value = event.headers?.authorization || event.headers?.Authorization || '';
  return value.startsWith('Bearer ') ? value.slice(7).trim() : '';
}

function getClient(event, token = '') {
  const {url, key} = getSupabaseConfig();
  return createClient(url, key, token ? {
    global: {headers: {Authorization: `Bearer ${token}`}},
  } : undefined);
}

async function requireUser(event) {
  const token = getBearerToken(event);
  if (!token) return {error: json(event, 401, {error: 'Authentication required'})};

  const supabase = getClient(event, token);
  const {data, error} = await supabase.auth.getUser(token);
  if (error || !data.user) {
    return {error: json(event, 401, {error: 'Invalid or expired session'})};
  }

  return {supabase, user: data.user};
}

function normalizeHandle(value) {
  return String(value || '').trim().toLowerCase().replace(/^@/, '');
}

module.exports = {
  getClient,
  getHeaders,
  json,
  normalizeHandle,
  options,
  requireUser,
};
