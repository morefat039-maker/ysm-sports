// Sofascore player ratings, pushed in by an external browser job (Sofascore blocks servers, so the site cannot fetch them itself).
// POST ?s=SECRET  {date:"YYYY-MM-DD", home, away, started?, finished?, h:{shirtNo:rating}, a:{shirtNo:rating}, hn?:{name:rating}, an?:{name:rating}, stats?:[{name,h,a}]}
// GET  ?date=YYYY-MM-DD   lists stored entries (ratings only; read by api/fotmob.js).
const { kvGet, kvSet } = require('./_push.js');
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const num = o => { const r = {}; for (const [k, v] of Object.entries(o || {})) { const x = Math.round(Number(v) * 10) / 10; if (x > 0 && x <= 10 && String(k).length <= 40) r[String(k)] = x; } return r; };
module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  try {
    const map = (await kvGet('sofa')) || {};
    if (req.method === 'POST') {
      if (!process.env.TICK_SECRET || String((req.query || {}).s || '') !== process.env.TICK_SECRET) { res.statusCode = 403; return res.end('{"error":"forbidden"}'); }
      let body = ''; for await (const c of req) body += c;
      const j = JSON.parse(body || '{}');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(j.date || '') || !j.home || !j.away) { res.statusCode = 400; return res.end('{"error":"need date,home,away"}'); }
      const e = { home: String(j.home), away: String(j.away), t: Date.now(), started: !!j.started, finished: !!j.finished, h: num(j.h), a: num(j.a), hn: num(j.hn), an: num(j.an) };
      if (Array.isArray(j.stats)) e.stats = j.stats.slice(0, 40).map(x => ({ name: String(x.name || ''), h: String(x.h ?? ''), a: String(x.a ?? '') }));
      const l = (map[j.date] || []).filter(x => !(norm(x.home) === norm(e.home) && norm(x.away) === norm(e.away)));
      l.push(e); map[j.date] = l;
      // keep only the last 4 days
      const keep = Object.keys(map).sort().slice(-4); for (const k of Object.keys(map)) if (!keep.includes(k)) delete map[k];
      await kvSet('sofa', map);
      return res.end(JSON.stringify({ ok: true, date: j.date, entries: l.length, h: Object.keys(e.h).length, a: Object.keys(e.a).length }));
    }
    res.setHeader('cache-control', 'no-store');
    const d = String((req.query || {}).date || '');
    res.end(JSON.stringify(d ? (map[d] || []) : map));
  } catch (e) { res.statusCode = 500; res.end(JSON.stringify({ error: String((e && e.message) || e) })); }
};
