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
  const out = { kept: [], dropped: [], unknown: [], sample: [], pending: [], errors: [] };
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
    // A match date is only ever learned from 365Scores, never assumed. Days are fetched
    // one by one (a wide range gets capped and silently misses dates), then any entry that
    // is still undated is looked up by its own game id, but only when it is old enough.
    const gameDate = new Map();
    const remember = (data) => {
      if (!data || !Array.isArray(data.games)) return;
      for (const g of data.games) {
        if (!g || g.id == null || !g.startTime || Number.isNaN(Date.parse(g.startTime))) continue;
        gameDate.set(String(g.id), cairoDate(g.startTime));
      }
    };
    for (const day of windowDays) {
      try {
        const daily = await jget(scoresUrl(day, day));
        remember(daily);
        try { collectGames(daily, day); } catch (e) { out.errors.push('collect ' + day + ': ' + String((e && e.message) || e)); }
      } catch (e) { out.errors.push('day ' + day + ': ' + String((e && e.message) || e)); }
    }
    try {
      const range = await jget(scoresUrl(windowDays[0], windowDays[windowDays.length - 1]));
      remember(range);
      try { collectGames(range); } catch (e) { out.errors.push('collect range: ' + String((e && e.message) || e)); }
    } catch (e) { out.errors.push('range: ' + String((e && e.message) || e)); }
    // Every entry the day fetches could not date gets looked up by its own game id, oldest
    // first. Capped so one run cannot hammer 365Scores; the rest stay "unknown" and are kept.
    const undated = [];
    for (const k of Object.keys(map)) {
      if (k === '__debug') continue;
      const id = String(k).split(':')[0];
      if (gameDate.has(id)) continue;
      const added = Date.parse((map[k] && map[k].added) || '');
      undated.push({ k: k, id: id, added: Number.isFinite(added) ? added : 0 });
    }
    undated.sort((a, b) => a.added - b.added);
    let lookups = 0;
    for (const item of undated) {
      if (lookups >= 60) break;
      lookups++;
      try {
        const one = await jget(`${B365}/game/?${Q365}&gameId=${item.id}`);
        const g = one && (one.game || one);
        if (g && g.startTime) gameDate.set(item.id, cairoDate(g.startTime));
      } catch (e) { out.errors.push('game ' + item.id + ': ' + String((e && e.message) || e)); }
    }
    const lowDay = windowDays[0];
    const highDay = windowDays[windowDays.length - 1];
    for (const k of Object.keys(map)) {
      if (k === '__debug') continue;
      const id = String(k).split(':')[0];
      const day = gameDate.get(id);
      let verdict;
      if (!day) { out.unknown.push(k); verdict = 'unknown'; }
      else if (day < lowDay || day > highDay) { delete map[k]; out.dropped.push(k); verdict = 'dropped@' + day; }
      else { out.kept.push(k); verdict = 'kept@' + day; }
      if (out.sample.length < 8) out.sample.push(k + ' ' + verdict);
    }
    out.lookups = lookups;
    out.knownDates = gameDate.size;
    out.window = [lowDay, highDay];
    map.__debug = { at: new Date().toISOString(), window: out.window, knownDates: out.knownDates, lookups: lookups, kept: out.kept.length, dropped: out.dropped.length, unknown: out.unknown.length, sample: out.sample, errors: out.errors.slice(0, 4) };
    // Never write when nothing could be dated: an outage must not empty the store.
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
