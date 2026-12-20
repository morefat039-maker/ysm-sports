// Daily cron: keep the pressxi store fresh for Ahly / Zamalek / Egypt NT.
// - drops entries older than PRESSXI_KEEP_DAYS (default 21) so the document stays bounded
// - lists watched matches today+tomorrow that still lack a press XI entry ("pending")
// It no longer drops an entry just because its match is not in today's 365 feed: that
// deleted every past day's lineups twice a day (see the "store reset" of Dec 19-20).
const { ecItems, kvGet, kvSet, jget, B365, Q365 } = require('./_push.js');
const SLUGS = ['al-ahly-sc', 'zamalek-sc', 'egypt'];
const KEEP_DAYS = Math.max(1, Number(process.env.PRESSXI_KEEP_DAYS || 21));
module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  if (String((req.query || {}).s || '') !== process.env.TICK_SECRET) { res.statusCode = 403; return res.end('{"error":"forbidden"}'); }
  const out = { kept: [], dropped: [], pending: [], errors: [] };
  try {
    const map = (await kvGet('pressxi')) || ((await ecItems()).pressxi || {});
    const now = Date.now(), cutoff = now - KEEP_DAYS * 864e5;
    for (const k of Object.keys(map)) {
      const e = map[k] || {};
      let t = Date.parse(e.added || '');
      if (!t) { e.added = new Date(now).toISOString(); t = now; }
      if (t < cutoff) { delete map[k]; out.dropped.push(k); }
      else out.kept.push(k);
    }
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
    const tmr = new Date(now + 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
    const all = await jget(`${B365}/games/allscores/?${Q365}&startDate=${today}&endDate=${tmr}&sports=1&showOdds=false`);
    const games = (all.games || []);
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
