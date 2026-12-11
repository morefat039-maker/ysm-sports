const webpush = require('web-push');

const EC = process.env.EC_ID;
const TOK = process.env.VERCEL_TOKEN;
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const TEAM_SLUGS = ['al-ahly-sc', 'real-madrid'];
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
async function kvGet(name) {
  try {
    const s = await kvGetRaw(name);
    if (s === null || s === undefined) return null;
    const j = JSON.parse(s);
    if (j && typeof j === 'object') { _lastGood.set(name, j); return j; }
  } catch (e) {}
  return _lastGood.has(name) ? _lastGood.get(name) : null;
}
async function kvSet(name, value) {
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
