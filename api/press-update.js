// Daily cron: keep the pressxi store fresh for Ahly / Zamalek / Egypt NT.
// - keeps match entries in a symmetric Cairo-date window around today
// - PRESSXI_KEEP_DAYS is the odd window size (default 13; 13 means today +/- 6 days)
// - lists watched matches today+tomorrow that still lack a press XI entry ("pending")
const { ecItems, kvGet, kvSet, jget, B365, Q365 } = require('./_push.js');
const SLUGS = ['al-ahly-sc', 'zamalek-sc', 'egypt'];
const keepDaysValue = Number(process.env.PRESSXI_KEEP_DAYS || 13);
const KEEP_DAYS = Number.isFinite(keepDaysValue) ? Math.max(1, Math.floor(keepDaysValue)) : 13;
const WINDOW_RADIUS = Math.floor(KEEP_DAYS / 2);
const cairoDate = value => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(value));
  const part = type => parts.find(x => x.type === type).value;
  return `${part('year')}-${part('month')}-${part('day')}`;
};
const shiftDate = (iso, offset) => {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10);
};
const dateFor365 = iso => {
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
};
const scoresUrl = (from, to) => `${B365}/games/allscores/?${Q365}&startDate=${dateFor365(from)}&endDate=${dateFor365(to)}&sports=1&showOdds=false`;
module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  if (String((req.query || {}).s || '') !== process.env.TICK_SECRET) { res.statusCode = 403; return res.end('{"error":"forbidden"}'); }
  const out = { kept: [], dropped: [], unknown: [], pending: [], errors: [] };
  try {
    const map = (await kvGet('pressxi')) || ((await ecItems()).pressxi || {});
    const today = cairoDate(new Date());
    const tmr = shiftDate(today, 1);
    const windowDays = Array.from({ length: WINDOW_RADIUS * 2 + 1 }, (_, i) => shiftDate(today, i - WINDOW_RADIUS));
    const windowDaySet = new Set(windowDays);
    const windowGames = new Map();
    const coveredDays = new Set();
    const collectGames = (data, expectedDay) => {
      if (!data || !Array.isArray(data.games)) throw new Error('Invalid 365Scores response for press-XI retention window');
      let foundExpected = false;
      for (const g of data.games) {
        if (!g || g.id == null || !g.startTime || Number.isNaN(Date.parse(g.startTime))) continue;
        const day = cairoDate(g.startTime);
        if (expectedDay) {
          if (day !== expectedDay) continue;
          foundExpected = true;
        } else if (!windowDaySet.has(day)) continue;
        windowGames.set(String(g.id), g);
        coveredDays.add(day);
      }
      if (expectedDay) {
        if (data.games.length && !foundExpected) throw new Error(`365Scores returned no games for ${dateFor365(expectedDay)}`);
        coveredDays.add(expectedDay);
      }
    };
    // Look-up index over a wide window: an entry may only be dropped when its own match
    // date is known. A match we cannot find is NOT evidence that it is gone, so entries
    // whose date stays unknown are kept untouched and reported.
    const gameDate = new Map();
    const remember = (data) => {
      if (!data || !Array.isArray(data.games)) return;
      for (const g of data.games) {
        if (!g || g.id == null || !g.startTime || Number.isNaN(Date.parse(g.startTime))) continue;
        gameDate.set(String(g.id), cairoDate(g.startTime));
      }
    };
    try { remember(await jget(scoresUrl(shiftDate(today, -30), shiftDate(today, 30)))); } catch (e) { out.errors.push('lookup: ' + String((e && e.message) || e)); }
    const range = await jget(scoresUrl(windowDays[0], windowDays[windowDays.length - 1]));
    remember(range);
    collectGames(range);
    // 365Scores may cap a broad request; fetch any dates it did not return separately.
    for (const day of windowDays) {
      if (coveredDays.has(day)) continue;
      try {
        const daily = await jget(scoresUrl(day, day));
        remember(daily);
        collectGames(daily, day);
      } catch (e) { out.errors.push('day ' + day + ': ' + String((e && e.message) || e)); }
    }
    const lowDay = windowDays[0];
    const highDay = windowDays[windowDays.length - 1];
    for (const k of Object.keys(map)) {
      const id = String(k).split(':')[0];
      const day = gameDate.get(id);
      if (!day) { out.unknown.push(k); continue; }
      if (day < lowDay || day > highDay) { delete map[k]; out.dropped.push(k); }
      else out.kept.push(k);
    }
    // If the lookup produced nothing at all, never write: a total outage must not wipe the store.
    const hasLookup = gameDate.size > 0;
    const games = Array.from(windowGames.values()).filter(g => {
      const day = cairoDate(g.startTime);
      return day === today || day === tmr;
    });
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
    if (hasLookup || !Object.keys(map).length) await kvSet('pressxi', map);
    else out.skippedWrite = true;
  } catch (e) { out.errors.push(String((e && e.message) || e)); }
  res.end(JSON.stringify(out));
};
