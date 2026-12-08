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


// State store on Vercel Blob (Edge Config free tier caps writes at 250/month).
const BT = process.env.BLOB_READ_WRITE_TOKEN || '';
const BSTORE = 'mvhmnihyunvydtsk';
async function stateGet(items) {
  try {
    const r = await fetch(`https://${BSTORE}.public.blob.vercel-storage.com/state.json?t=${Date.now()}`, { cache: 'no-store' });
    if (r.ok) { const j = await r.json(); if (j && typeof j === 'object') return j; }
  } catch (e) {}
  return items && items.state && typeof items.state === 'object' ? items.state : {};
}
async function stateSet(state) {
  const r = await fetch('https://blob.vercel-storage.com/state.json', {
    method: 'PUT',
    headers: { authorization: `Bearer ${BT}`, 'x-api-version': '7', 'x-add-random-suffix': '0', 'x-allow-overwrite': '1', 'x-cache-control-max-age': '0', 'x-content-type': 'application/json' },
    body: JSON.stringify(state),
  });
  if (!r.ok) throw new Error('state write ' + r.status + ' ' + (await r.text()).slice(0, 120));
}

async function kvGet(name) {
  try {
    const r = await fetch(`https://${BSTORE}.public.blob.vercel-storage.com/${name}.json?t=${Date.now()}`, { cache: 'no-store' });
    if (r.ok) { const j = await r.json(); if (j && typeof j === 'object') return j; }
  } catch (e) {}
  return null;
}
async function kvSet(name, value) {
  const r = await fetch(`https://blob.vercel-storage.com/${name}.json`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${BT}`, 'x-api-version': '7', 'x-add-random-suffix': '0', 'x-allow-overwrite': '1', 'x-cache-control-max-age': '0', 'x-content-type': 'application/json' },
    body: JSON.stringify(value),
  });
  if (!r.ok) throw new Error('kv write ' + name + ' ' + r.status);
}

module.exports = { kvGet, kvSet, stateGet, stateSet, ecItems, ecSet, jget, sendAll, TEAM_SLUGS, B365, Q365 };
