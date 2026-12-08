const { stateGet, stateSet, ecItems, ecSet, jget, sendAll, TEAM_SLUGS, B365, Q365 } = require('./_push');

const sleep = ms => new Promise(r => setTimeout(r, ms));
const team = (g, side) => g[side + 'Competitor'] || {};
const slugOf = c => (c.nameForURL || '').toLowerCase();
const isWatched = g => TEAM_SLUGS.includes(slugOf(team(g, 'home'))) || TEAM_SLUGS.includes(slugOf(team(g, 'away')));

async function push(subs, payload) {
  const dead = await sendAll(subs, payload);
  if (dead.length) {
    try {
      const items = await ecItems();
      const keep = (items.subs || []).filter(x => !dead.includes(x.endpoint));
      await ecSet('subs', keep);
    } catch (e) {}
  }
}

module.exports = async (req, res) => {
  const q = req.query || {};
  if (q.s !== process.env.TICK_SECRET && q.hb !== '1') return res.status(403).json({ ok: false });
  try {
    const items = await ecItems();
    const state = await stateGet(items);
    state.games = state.games || {};
    if ((state.lockUntil || 0) > Date.now()) return res.json({ ok: true, skipped: true });
    state.lockUntil = Date.now() + 310000;
    await stateSet(state);
    const subs = items.subs || [];
    const deadline = Date.now() + 285000;
    let loops = 0, pushes = 0, lastActive = false;
    while (Date.now() < deadline) {
      loops++;
      const d = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
      const data = await jget(`${B365}/games/allscores/?${Q365}&startDate=${d}&endDate=${d}&sports=1&showOdds=false`);
      const games = (data.games || []).filter(isWatched);
      let active = false, changed = false;
      for (const g of games) {
        const __ix = t => (t.countryId === 6 || /(\u0645\u0643\u0627\u0628\u064a|\u0645\u0627\u0643\u0627\u0628\u064a|\u0647\u0628\u0648\u0639\u064a\u0644|\u0647\u0627\u0628\u0648\u0639\u064a\u0644|\u0628\u064a\u062a\u0627\u0631|\u0628\u0646\u064a \u064a\u0647\u0648\u062f\u0627|\u0639\u064a\u0631\u0648\u0646\u064a|\u062a\u0644 \u0623\u0628\u064a\u0628|\u062a\u0644 \u0627\u0628\u064a\u0628|Maccabi|Hapoel|Beitar|Bnei Yehuda|Ironi)/i.test(t.name || '')) ? 'ـــــــ' : (t.name || ''); const home = __ix(team(g, 'home')), away = __ix(team(g, 'away'));
        const comp = (data.competitions || []).find(c => c.id === g.competitionId);
        const compName = comp ? comp.name : '';
        const gs = state.games[g.id] || (state.games[g.id] = {});
        const sg = g.statusGroup;
        const startTs = new Date(g.startTime).getTime();
        const pair = home + ' ضد ' + away;
        const h = team(g, 'home').score, a = team(g, 'away').score;
        if (sg === 3 && !gs.kick) {
          if (subs.length) { await push(subs, { title: 'بدأت الماتش ⚽', body: pair + ' — ' + compName, tag: 'kick-' + g.id, url: '/' }); pushes++; }
          gs.kick = true; changed = true;
        }
        if (sg === 3 || sg === 4) {
          if (gs.hs === undefined) { gs.hs = h; gs.as = a; changed = true; }
          else if (h !== gs.hs || a !== gs.as) {
            let scorer = '';
            try {
              const det = await jget(`${B365}/game/?${Q365}&gameId=${g.id}`);
              const evs = ((det.game && det.game.events) || []).filter(e => (e.eventType || {}).id === 1);
              const last = evs[evs.length - 1];
              if (last && last.playerId) {
                const m = ((det.game && det.game.members) || []).find(x => x.id === last.playerId);
                if (m && m.name) {
                  scorer = (last.eventType.subTypeId === 2 ? 'هدف عكسي — ' : '') + m.name;
                  if (last.gameTimeDisplay) scorer = last.gameTimeDisplay + ' — ' + scorer;
                }
              }
            } catch (e) {}
            if (subs.length) { await push(subs, { title: `جوووول ⚽ ${home} ${h} - ${a} ${away}`, body: scorer || pair, tag: 'score-' + g.id, url: '/' }); pushes++; }
            gs.hs = h; gs.as = a; changed = true;
          }
        }
        if (sg === 4 && !gs.ft) {
          if (subs.length) { await push(subs, { title: 'نهاية الماتش 🏁', body: `${home} ${h} - ${a} ${away} — ${compName}`, tag: 'ft-' + g.id, url: '/' }); pushes++; }
          gs.ft = true; changed = true;
        }
        if (sg === 3 || (sg === 2 && startTs - Date.now() < 15 * 60000) || (sg === 4 && !gs.ft)) active = true;
      }
      if (changed) await stateSet(state);
      lastActive = active;
      if (!active) break;
      await sleep(12000);
    }
    state.lockUntil = Date.now();
    try { await stateSet(state); } catch (e) {}
    // self-chain: keep coverage continuous while a watched match is live or starting soon
    let chained = false;
    if (lastActive && q.s === process.env.TICK_SECRET) {
      try {
        const base = 'https://' + (req.headers.host || 'ysm-sports.vercel.app');
        fetch(base + '/api/push-tick?s=' + encodeURIComponent(process.env.TICK_SECRET) + '&chain=1').catch(() => {});
        chained = true;
      } catch (e) {}
    }
    res.json({ ok: true, loops, pushes, subs: subs.length, chained });
  } catch (e) { res.status(200).json({ ok: false, err: String(e) }); }
};
