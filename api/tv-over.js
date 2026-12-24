// POST ?s=SECRET {date,home,away,ch?,co?} upsert a channel/commentator override (Blob store); {delete:true,...} removes. GET lists.
const { kvGet, kvSet } = require('./_push.js');
module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  try {
    const map = (await kvGet('tvover')) || {};
    if (req.method === 'POST') {
      if (String((req.query || {}).s || '') !== process.env.TICK_SECRET) { res.statusCode = 403; return res.end('{"error":"forbidden"}'); }
      let body = ''; for await (const c of req) body += c;
      const parsed = JSON.parse(body || '{}');
      const items = Array.isArray(parsed) ? parsed : [parsed];
      let last = 0, dt = '';
      for (const j of items) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(j.date || '') || !j.home || !j.away) { res.statusCode = 400; return res.end('{"error":"need date,home,away"}'); }
        const l = (map[j.date] || []).filter(x => !(x.home === j.home && x.away === j.away));
        const more = Array.isArray(j.more) ? j.more.filter(x => x && (x.ch || x.co)).slice(0, 6).map(x => ({ ch: String(x.ch || ''), co: String(x.co || '') })) : [];
        if (!j.delete && (j.ch || j.co || more.length || (j.manual && j.manual.league && j.manual.time))) { const e = { home: j.home, away: j.away }; if (j.ch) e.ch = j.ch; if (j.co) e.co = j.co; if (j.force) e.force = true; if (more.length) e.more = more; if (j.manual && j.manual.league && j.manual.time) e.manual = { league: String(j.manual.league), time: String(j.manual.time) }; l.push(e); }
        if (l.length) map[j.date] = l; else delete map[j.date];
        last = l.length; dt = j.date;
      }
      await kvSet('tvover', map);
      return res.end(JSON.stringify({ ok: true, date: dt, entries: last }));
    }
    res.setHeader('cache-control', 'no-store');
    res.end(JSON.stringify(map));
  } catch (e) { res.statusCode = 500; res.end(JSON.stringify({ error: String((e && e.message) || e) })); }
};
