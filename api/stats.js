const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const IDS = [572, 573, 7685, 552, 624, 627, 7, 11, 17, 25, 35, 649, 57, 73, 78, 623, 568, 8400, 5582, 8268];
const BASE = 'https://webws.365scores.com/web/stats/?appTypeId=5&langId=27&timezoneName=Africa/Cairo&userCountryId=21&competitions=';
const KINDS = { goals: 'الأهداف', assists: 'صناعة', cs: 'شباك نظيفة' };
async function get(u) { let err; for (let i = 0; i < 3; i++) { try { const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 8000); const r = await fetch(u, { headers: { 'user-agent': UA, 'accept-language': 'ar' }, signal: ac.signal }); clearTimeout(to); if (!r.ok) throw new Error(u + ' ' + r.status); return await r.text(); } catch (e) { err = e; await new Promise(r => setTimeout(r, 400)); } } throw err; }

module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  const out = await Promise.all(IDS.map(async id => {
    try {
      const j = JSON.parse(await get(BASE + id));
      const teams = {}; (j.competitors || []).forEach(c => { teams[c.id] = (c.countryId === 6 || /(\u0645\u0643\u0627\u0628\u064a|\u0645\u0627\u0643\u0627\u0628\u064a|\u0647\u0628\u0648\u0639\u064a\u0644|\u0647\u0627\u0628\u0648\u0639\u064a\u0644|\u0628\u064a\u062a\u0627\u0631|\u0628\u0646\u064a \u064a\u0647\u0648\u062f\u0627|\u0639\u064a\u0631\u0648\u0646\u064a|\u062a\u0644 \u0623\u0628\u064a\u0628|\u062a\u0644 \u0627\u0628\u064a\u0628|Maccabi|Hapoel|Beitar|Bnei Yehuda|Ironi)/i.test(c.name||'')) ? { name: 'ـــــــ', iv: 1, hide: true } : { name: c.name, iv: c.imageVersion || 1 }; });
      const tabs = (j.stats && j.stats.athletesStats && j.stats.athletesStats.tables) || [];
      const res2 = { id, name: ((j.competitions || [])[0] || {}).name || '' };
      for (const [k, nm] of Object.entries(KINDS)) {
        const t = tabs.find(x => x.name === nm);
        res2[k] = t ? t.rows.filter(r => r.stats && r.stats[0] && Number(r.stats[0].value) > 0).slice(0, 15).map(r => {
          const tm = teams[r.entity.competitorId] || {};
          return { pid: r.entity.id, piv: r.entity.imageVersion || 1, name: r.entity.name, tid: tm.hide ? 'x' : r.entity.competitorId, team: tm.name || '', tiv: tm.iv || 1, v: r.stats[0].value };
        }) : [];
      }
      return res2;
    } catch (e) { return { id, name: '', goals: [], assists: [], cs: [], err: String(e) }; }
  }));
  res.setHeader('cache-control', 's-maxage=600');
  res.end(JSON.stringify({ comps: out }));
};