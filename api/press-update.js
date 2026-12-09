// Daily cron: keep the pressxi store fresh for Ahly / Zamalek / Egypt NT.
// - drops entries for finished matches
// - lists watched matches today+tomorrow that still lack a press XI entry ("pending")
// Auto-scraping press articles is intentionally NOT here yet (no reliable machine-readable
// source verified); entries are seeded via POST /api/press-xi from verified press posts.
const { ecItems, kvGet, kvSet, jget, B365, Q365 } = require('./_push.js');
const SLUGS = ['al-ahly-sc', 'zamalek-sc', 'egypt'];
module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  if (String((req.query || {}).s || '') !== process.env.TICK_SECRET) { res.statusCode = 403; return res.end('{"error":"forbidden"}'); }
  const out = { kept: [], dropped: [], pending: [], errors: [] };
  try {
    const map = (await kvGet('pressxi')) || ((await ecItems()).pressxi || {});
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
    const tmr = new Date(Date.now() + 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
    const all = await jget(`${B365}/games/allscores/?${Q365}&startDate=${today}&endDate=${tmr}&sports=1&showOdds=false`);
    const games = (all.games || []);
    // Keys are "<gameId>", "<gameId>:home" or "<gameId>:away": keep the suffix when matching games.
    const baseId = (k) => String(k).split(':')[0];
    for (const k of Object.keys(map)) {
      const g = games.find(x => String(x.id) === baseId(k));
      if (!g || g.statusGroup === 4) { delete map[k]; out.dropped.push(k); }
      else out.kept.push(k);
    }
    for (const g of games) {
      const slugs = [g.homeCompetitor && g.homeCompetitor.nameForURL, g.awayCompetitor && g.awayCompetitor.nameForURL];
      if (!slugs.some(x => SLUGS.includes(x))) continue;
      if (g.statusGroup !== 2) continue;
      const id = String(g.id);
      const plain = map[id];
      const need = [];
      if (!map[id + ':home'] && !(plain && plain.side === 'home')) need.push('home');
      if (!map[id + ':away'] && !(plain && plain.side === 'away')) need.push('away');
      if (!need.length) continue;
      out.pending.push({ id: g.id, home: g.homeCompetitor && g.homeCompetitor.name, away: g.awayCompetitor && g.awayCompetitor.name, start: g.startTime, sides: need });
    }
    await kvSet('pressxi', map);
  } catch (e) { out.errors.push(String((e && e.message) || e)); }
  res.end(JSON.stringify(out));
};
