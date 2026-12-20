// Expected/official press lineups store (Key Value document "pressxi").
// GET: public map gameId -> entry {side,formation,source,lines,official?,photos?,nums?,added?}
// photos: {playerName: imageUrl} and nums: {playerName: shirtNumber} fill a player the
// 365 lineup match could not resolve; the 365 photo/number still wins when it resolves.
// added: ISO timestamp of first write, used by press-update to age entries out.
// POST (secret): {gameId, entry} upsert, or {delete: gameId} remove.
const { ecItems, kvGet, kvSet } = require('./_push.js');
const getMap = async () => (await kvGet('pressxi')) || ((await ecItems()).pressxi || {});
module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  try {
    if (req.method === 'POST') {
      if (String((req.query || {}).s || '') !== process.env.TICK_SECRET) { res.statusCode = 403; return res.end('{"error":"forbidden"}'); }
      let body = ''; for await (const c of req) body += c;
      const j = JSON.parse(body || '{}');
      const map = await getMap();
      if (j.delete) delete map[String(j.delete)];
      else if (j.gameId && j.entry) {
        const key = String(j.gameId);
        const e = Object.assign({}, j.entry);
        if (!e.added) e.added = (map[key] && map[key].added) || new Date().toISOString();
        map[key] = e;
      }
      else { res.statusCode = 400; return res.end('{"error":"need {gameId,entry} or {delete}"}'); }
      await kvSet('pressxi', map);
      return res.end(JSON.stringify({ ok: true, keys: Object.keys(map) }));
    }
    const map = await getMap();
    res.setHeader('cache-control', 's-maxage=300, stale-while-revalidate=600');
    res.end(JSON.stringify(map));
  } catch (e) { res.statusCode = 500; res.end(JSON.stringify({ error: String((e && e.message) || e) })); }
};
