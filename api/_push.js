const webpush = require('web-push');

const EC = process.env.EC_ID;
const TOK = process.env.VERCEL_TOKEN;
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
// Al Ahly / Real Madrid push notifications were removed at the user's request (Dec 16, 2026).
const TEAM_SLUGS = [];
const B365 = 'https://webws.365scores.com/web';
const Q365 = 'appTypeId=5&langId=27&timezoneName=Africa/Cairo&userCountryId=21';

// Standalone host: Edge Config is not used. Keys live in Blob as ec-<key>.
async function ecItems() {
  const o = {};
  for (const k of ['subs', 'probe']) { const v = await kvGet('ec-' + k); if (v !== null && v !== undefined) o[k] = v.v !== undefined ? v.v : v; }
  return o;
}
async function ecSet(key, value) { await kvSet('ec-' + key, { v: value }); }

async function jget(u) {
  const r = await fetch(u, { headers: { 'user-agent': UA, 'accept-language': 'ar' } });
  if (!r.ok) throw new Error(u + ' ' + r.status);
  return r.json();
}

async function sendAll(subs, payload) {
  webpush.setVapidDetails('mailto:notifications@ysm-sports.vercel.app', process.env.VAPID_PUB, process.env.VAPID_PRIV);
  const dead = [];
  for (const s of subs) {
    try {
      await webpush.sendNotification(s, JSON.stringify(payload), { TTL: 300 });
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) dead.push(s.endpoint);
      else throw e;
    }
  }
  return dead;
}


// State store on Render Key Value (Redis). One JSON document per key, same names as before.
const { kvGetRaw, kvSetRaw } = require('./_kv.js');
const _lastGood = new Map();
// How many entries a stored document holds, and whether it is a plain list.
// The write guard uses this so a flaky first read can never persist a stub over real data.
function shapeOf(v) {
  if (v === null || v === undefined) return { n: 0, arr: false };
  if (Array.isArray(v)) return { n: v.length, arr: true };
  if (typeof v !== 'object') return { n: 0, arr: false };
  if (v.v !== undefined) return shapeOf(v.v);
  if (v.games && typeof v.games === 'object' && !Array.isArray(v.games)) return { n: Object.keys(v.games).length, arr: false };
  return { n: Object.keys(v).length, arr: false };
}
// Redis on a cold connection can answer the very first GET with nothing.
// Read once more before believing an empty answer.
async function kvRead(name) {
  let s = await kvGetRaw(name).catch(() => null);
  if (s === null || s === undefined || s === '') {
    await new Promise(r => setTimeout(r, 300));
    const s2 = await kvGetRaw(name).catch(() => null);
    if (s2 !== null && s2 !== undefined && s2 !== '') {
      console.error('[kv] empty first read for "' + name + '", retry returned ' + s2.length + ' bytes');
      s = s2;
    }
  }
  return s;
}
async function kvGet(name) {
  try {
    const s = await kvRead(name);
    if (s === null || s === undefined) return null;
    const j = JSON.parse(s);
    if (j && typeof j === 'object') { _lastGood.set(name, j); return j; }
  } catch (e) {}
  return _lastGood.has(name) ? _lastGood.get(name) : null;
}
// Guard against the read-modify-write data loss: if the callers' read came back empty,
// they build a map with just the new entry, and writing it wipes the document. So before
// persisting, read the stored copy once and refuse a write that collapses it.
// Normal writes (same size, larger, or a small shrink) go through untouched.
async function kvSet(name, value) {
  let prev = null;
  try { const s = await kvRead(name); if (s) prev = JSON.parse(s); } catch (e) {}
  const A = shapeOf(prev), B = shapeOf(value);
  const wiped = A.n > 0 && B.n === 0 && !B.arr;
  const stub = A.n >= 3 && B.n <= 1;
  const collapsed = A.n >= 8 && B.n * 8 <= A.n;
  if (wiped || stub || collapsed) {
    const msg = '[kv] refused write to "' + name + '": stored ' + A.n + ' entries, incoming ' + B.n + ' — kept the stored copy';
    console.error(msg);
    const err = new Error(msg);
    err.code = 'KV_SHRINK_GUARD';
    err.key = name;
    err.stored = A.n;
    err.incoming = B.n;
    throw err;
  }
  await kvSetRaw(name, JSON.stringify(value));
  _lastGood.set(name, value);
}
async function stateGet(items) {
  const s = await kvGet('state');
  if (s && typeof s === 'object') return s;
  return items && items.state && typeof items.state === 'object' ? items.state : {};
}
async function stateSet(state) { await kvSet('state', state); }

module.exports = { kvGet, kvSet, stateGet, stateSet, ecItems, ecSet, jget, sendAll, TEAM_SLUGS, B365, Q365 };
