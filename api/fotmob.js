const crypto = require('crypto');
const { kvGet } = require('./_push.js');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';

// FotMob's public API requires an "x-mas" header:
// base64(JSON{body:{url,code,foo,buildTime}, signature: MD5(JSON.stringify(body)+secret).toUpperCase()})
// foo/buildTime/secret live in FotMob's frontend bundle and rotate on deploys.
// On a 401 we re-extract them once from the live _app chunk and retry.
let FM = {
  foo: 'production:edf0a35fc44505537e6c0141bc19582a03ffb240',
  buildTime: '1796391363542',
  secret: 'b0373f4d0743707732472d658ccc12ff7577eca80b90710e21b9b814883c99ea',
};

function xmas(url) {
  const body = { url, code: Date.now(), foo: FM.foo, buildTime: FM.buildTime };
  const sig = crypto.createHash('md5').update(JSON.stringify(body) + FM.secret).digest('hex').toUpperCase();
  return Buffer.from(JSON.stringify({ body, signature: sig }), 'utf8').toString('base64');
}

async function refreshSecrets() {
  const homeRes = await fetch('https://www.fotmob.com/', { headers: { 'user-agent': UA } });
  const home = await homeRes.text();
  const m = home.match(/src="(https:\/\/static\.fotmob\.com\/_next\/static\/chunks\/(?:pages\/)?_app-[^"]+\.js)"/);
  if (!m) throw new Error('fotmob app chunk not found');
  const jsRes = await fetch(m[1], { headers: { 'user-agent': UA } });
  const js = await jsRes.text();
  const fb = js.match(/foo:"(production:[0-9a-f]{40})",buildTime:"(\d+)"/);
  const sc = js.match(/JSON\.stringify\(\w+\)\}([0-9a-f]{64})/);
  if (!fb || !sc) throw new Error('fotmob secrets not found in bundle');
  FM = { foo: fb[1], buildTime: fb[2], secret: sc[1] };
}

async function fmFetch(url, allowRefresh) {
  const r = await fetch('https://www.fotmob.com' + url, {
    headers: { 'user-agent': UA, 'x-mas': xmas(url), accept: 'application/json' },
  });
  if (r.status === 401 && allowRefresh) {
    await refreshSecrets();
    return fmFetch(url, false);
  }
  if (!r.ok) throw new Error('fotmob ' + r.status + ' ' + url);
  return r.json();
}

const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const slug = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

function findMatch(data, home, away) {
  const H = norm(home), A = norm(away);
  let best = null, bestScore = 0;
  for (const lg of data.leagues || []) {
    for (const m of lg.matches || []) {
      const mh = norm(m.home && m.home.name), ma = norm(m.away && m.away.name);
      if (!mh || !ma) continue;
      const hs = mh === H ? 2 : (H && (mh.includes(H) || H.includes(mh)) ? 1 : 0);
      const as = ma === A ? 2 : (A && (ma.includes(A) || A.includes(ma)) ? 1 : 0);
      if (hs > 0 && as > 0 && hs + as > bestScore) { best = m; bestScore = hs + as; }
    }
  }
  return best;
}

function sideRatings(team) {
  const n = {}, p = {};
  for (const pl of [...(team.starters || []), ...(team.subs || [])]) {
    const r = pl.performance && pl.performance.rating;
    if (typeof r !== 'number' || r <= 0) continue;
    const rec = { r: Math.round(r * 10) / 10 };
    if (pl.shirtNumber != null && pl.shirtNumber !== '') n[String(pl.shirtNumber)] = rec;
    const sl = slug(pl.name);
    if (sl) p[sl] = rec;
  }
  return { n, p };
}


// Sofascore ratings (pushed by the browser job into /api/sofa). Preferred over FotMob when present for this match.
async function sofaFor(date8, home, away, getter) {
  try {
    const iso = date8.slice(0, 4) + '-' + date8.slice(4, 6) + '-' + date8.slice(6);
    const map = await (getter || kvGet)('sofa');
    const l = (map && map[iso]) || [];
    const al = x => norm(x).replace(/^(fc|cf|afc|sc|ac|as|ss|us)/, '').replace(/^man(?=city|utd|united)/, 'manchester').replace(/utd$/, 'united').replace(/(fc|cf)$/, '');
    const H = al(home), A = al(away);
    const hit = (x, q) => { const n = al(x); return !!(n && q && (n === q || n.includes(q) || q.includes(n))); };
    for (const e of l) {
      const direct = hit(e.home, H) + hit(e.away, A), swapped = hit(e.home, A) + hit(e.away, H);
      if (direct >= 1 && direct >= swapped) return e;
      if (swapped >= 1) return { ...e, home: e.away, away: e.home, h: e.a, a: e.h, hn: e.an, an: e.hn };
    }
  } catch (e) {}
  return null;
}
function sofaSide(n, p) {
  const nn = {}, pp = {};
  for (const [k, v] of Object.entries(n || {})) nn[k] = { r: v };
  for (const [k, v] of Object.entries(p || {})) pp[slug(k)] = { r: v };
  return { n: nn, p: pp };
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=60');
  try {
    const q = req.query || {};
    let date = String(q.date || '').replace(/[^0-9]/g, '');
    if (!/^\d{8}$/.test(date)) {
      date = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }).replace(/-/g, '');
    }
    const home = String(q.home || ''), away = String(q.away || '');
    if (!home || !away) return res.status(200).json({ ok: false, reason: 'missing teams' });
    const so = await sofaFor(date, home, away);
    const useSofa = so && (Object.keys(so.h).length + Object.keys(so.a).length) >= 6;
    if (useSofa) {
      return res.status(200).json({ ok: true, src: 'sofascore', updated: so.t, started: so.started, finished: so.finished, home: sofaSide(so.h, so.hn), away: sofaSide(so.a, so.an) });
    }
    const list = await fmFetch('/api/data/matches?date=' + date + '&timezone=Africa%2FCairo&ccode3=EG', true);
    const m = findMatch(list, home, away);
    if (!m) return res.status(200).json({ ok: false, reason: 'no match' });
    const d = await fmFetch('/api/data/matchDetails?matchId=' + m.id, true);
    const lu = d.content && d.content.lineup;
    const st = (d.header && d.header.status) || {};
    if (!lu || !lu.homeTeam) return res.status(200).json({ ok: false, reason: 'no lineup', id: m.id });
    res.status(200).json({
      ok: true,
      id: m.id,
      started: !!st.started,
      finished: !!st.finished,
      home: sideRatings(lu.homeTeam),
      away: sideRatings(lu.awayTeam),
    });
  } catch (e) {
    res.status(200).json({ ok: false, reason: String((e && e.message) || e) });
  }
};
