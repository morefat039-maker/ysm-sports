// Restore / inspect the Key Value documents. Secret-gated by TICK_SECRET.
// POST {data:{name: value, ...}} writes each value as a JSON document.
// GET  ?get=name returns one stored document as stored.
const { kvGetRaw, kvSetRaw } = require('./_kv.js');
module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  const q = req.query || {};
  if (String(q.s || '') !== process.env.TICK_SECRET) { res.statusCode = 403; return res.end('{"error":"forbidden"}'); }
  try {
    if (req.method === 'GET') {
      if (!q.get) { res.statusCode = 400; return res.end('{"error":"need ?get=name"}'); }
      const raw = await kvGetRaw(String(q.get));
      res.setHeader('cache-control', 'no-store');
      return res.end(raw === null || raw === undefined ? 'null' : raw);
    }
    if (req.method !== 'POST') { res.statusCode = 405; return res.end('{"error":"GET or POST only"}'); }
    let body = ''; for await (const c of req) body += c;
    const j = JSON.parse(body || '{}');
    const data = j && j.data && typeof j.data === 'object' ? j.data : null;
    if (!data) { res.statusCode = 400; return res.end('{"error":"need {data:{name:value}}"}'); }
    const wrote = {};
    for (const [k, v] of Object.entries(data)) { const s = JSON.stringify(v); await kvSetRaw(k, s); wrote[k] = s.length; }
    res.end(JSON.stringify({ ok: true, wrote }));
  } catch (e) { res.statusCode = 500; res.end(JSON.stringify({ error: String((e && e.message) || e) })); }
};
