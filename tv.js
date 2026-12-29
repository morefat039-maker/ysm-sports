const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const MONTHS = { 'يناير': 1, 'فبراير': 2, 'مارس': 3, 'ابريل': 4, 'أبريل': 4, 'إبريل': 4, 'مايو': 5, 'يونيو': 6, 'يوليو': 7, 'أغسطس': 8, 'اغسطس': 8, 'سبتمبر': 9, 'أكتوبر': 10, 'اكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12 };
const dec = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
async function get(u) { let err; for (let i = 0; i < 3; i++) { try { const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 7000); const r = await fetch(u, { headers: { 'user-agent': UA, 'accept-language': 'ar' }, signal: ac.signal }); clearTimeout(to); if (!r.ok) throw new Error(u + ' ' + r.status); return await r.text(); } catch (e) { err = e; await new Promise(r => setTimeout(r, 400)); } } throw err; }

// User-forwarded confirmed data (from official-style posts the user sends).
// Applied after Kooora/Filgoal; overrides Yalla Shoot. Add one line per post.
const OVERRIDES = {
  // دندي يونايتد × سيلتك - الدوري الأسكتلندي الجولة 21، الأربعاء 30 ديسمبر 2026.
  // من صورة رادار كورة اللي بعتها: الشارقة الرياضية، والمعلق سالم السالمي.
  '2026-12-30': [
    { force: true, home: 'دندي يونايتد', away: 'سيلتك', ch: 'الشارقة الرياضية', co: 'سالم السالمي' },
  ],
  // كأس السوبر التركي 2027 (4 فرق، 4-9 يناير) - ON Sport حصريًا في مصر، والقناة الفرعية والمعلق لسه معلنوش
  '2027-01-04': [
    { home: 'جلطة سراي', away: 'قونيا سبور', ch: 'ON Sport' },
  ],
  '2027-01-05': [
    { home: 'طرابزون سبور', away: 'فنربخشة', ch: 'ON Sport' },
  ],
  // كأس السوبر الإسباني 2027 (إسطنبول، 2-6 فبراير) - MBC في الشرق الأوسط، من غير معلق معلن
  '2027-02-02': [
    { home: 'برشلونة', away: 'أتلتيكو مدريد', ch: 'MBC شاهد' },
  ],
  '2027-02-03': [
    { home: 'ريال سوسييداد', away: 'ريال مدريد', ch: 'MBC شاهد' },
  ],
  '2026-12-08': [
    { home: 'برشلونة', away: 'مانشستر سيتي', co: 'عامر الخوذيري' },
    { home: 'فياريال', away: 'صباح باكو', ch: 'beIN SPORTS 4', co: 'نوفل باشي' },
    { home: 'أستون فيلا', away: 'باريس سان جيرمان', ch: 'beIN SPORTS 2', co: 'أحمد البلوشي' },
    { home: 'نابولي', away: 'كلوب بروج', ch: 'beIN SPORTS 8', co: 'جواد بدة' },
  ],
  '2026-12-09': [
    { home: 'أرسنال', away: 'ريال مدريد', co: 'عصام الشوالي' },
  ],
  '2026-12-11': [
    { home: 'هامبورغ', away: 'شالكه', ch: 'MBC شاهد رياضة', co: 'نور الدين آيت علي' },
  ],
  '2026-12-12': [
    { force: true, home: 'شتوتجارت', away: 'يونيون برلين', ch: 'MBC Action', co: 'محمد حسين' },
    { force: true, home: 'كولن', away: 'لايبزيج', ch: 'MBC شاهد رياضة', co: 'عبدالعزيز الزيد' },
    { force: true, home: 'بوروسيا دورتموند', away: 'أوجسبورغ', ch: 'MBC شاهد رياضة', co: 'احمد النفيسة' },
    { force: true, home: 'بادربورن', away: 'إلفيرسبيرغ', ch: 'MBC شاهد رياضة', co: 'فهد الدريبي' },
    { force: true, home: 'بوروسيا مونشنجلادباخ', away: 'آينتراخت فرانكفورت', ch: 'MBC شاهد رياضة', co: 'محمد الخامسي' },
    { force: true, home: 'كالياري', away: 'فينيزيا', ch: 'STARZPLAY', co: 'فيصل الهندي' },
    { force: true, home: 'ليتشي', away: 'ساسولو', ch: 'STARZPLAY', co: 'احمد الخير' },
    { force: true, home: 'كومو', away: 'بولونيا', ch: 'STARZPLAY', co: 'محمد الشامسي' },
    { force: true, home: 'بالميراس', away: 'صن داونز', ch: 'beIN SPORTS 2', co: 'علي محمد علي' },
  ],
  '2026-12-14': [
    { home: 'سموحة', away: 'الزمالك', ch: 'ON Sport PLUS', co: 'أيمن الكاشف' },
    { home: 'نادي زد', away: 'السويس بتروجت', ch: 'ON Sport MAX', co: 'مؤمن حسن' },
    { home: 'بيراميدز', away: 'البنك الأهلي', ch: 'ON Sport MAX', co: 'محمد الشاذلي' },
    { home: 'الأهلي', away: 'بترول أسيوط', ch: 'ON Sport', co: 'محمد الكواليني' },
  ],
  '2026-12-15': [
    { home: 'الجونة', away: 'أبو قير للأسمدة', ch: 'ON Sport', co: 'محمد محمود عفيفي' },
    { home: 'القناة', away: 'الاتحاد السكندري', ch: 'ON Sport', co: 'بلال علام' },
    { home: 'وادي دجلة', away: 'سيراميكا كليوباترا', ch: 'ON Sport MAX', co: 'هشام معمر' },
    { force: true, home: 'يوروبا', away: 'مالقا', ch: 'MBC', co: 'عبدالعزيز السير' },
    { force: true, home: 'زامورا', away: 'ريال بيتيس', ch: 'MBC', co: 'فهد الدريبي' },
    { force: true, home: 'أنتيكيرا', away: 'فياريال', ch: 'MBC', co: 'نورالدين ايت علي' },
    { force: true, home: 'كارتاخينا', away: 'إشبيلية', ch: 'MBC', co: 'عبدالله الشهري' },
    { force: true, home: 'ريال سرقسطة', away: 'برشلونة', ch: 'MBC', co: 'أحمد النفيسة' },
    { force: true, home: 'مانشستر سيتي', away: 'برادفورد سيتي', ch: 'beIN 1', co: 'حسن العيدروس' },
    { force: true, home: 'بولونيا', away: 'باليرمو', ch: 'MBC Action', co: 'محمد أبو كبده' },
  ],
  '2026-12-16': [
    { home: 'الشرقية إنبي', away: 'طلائع الجيش', ch: 'ON Sport MAX', co: 'محمد الغياتي' },
    { home: 'المصري', away: 'غزل المحلة', ch: 'ON Sport', co: 'محمد مصطفى عفيفي' },
    { home: 'المقاولون العرب', away: 'مودرن سبورت', ch: 'ON Sport', co: 'طارق الأدور' },
  ],
};


const nz = s => String(s || '').replace(/[ً-ْـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/[^\u0621-\u064A0-9a-zA-Z ]/g, ' ').split(' ').filter(w => w && !['نادي', 'فريق', 'اف', 'سي', 'اس', 'كلوب', 'ستاد'].includes(w)).map(w => w.replace(/^ال/, '')).join('');
const simHit = (a, b) => { a = nz(a); b = nz(b); return !!a && !!b && (a === b || (a.length >= 4 && b.length >= 4 && (a.includes(b) || b.includes(a)))); };

async function kooora(date) {
  const [Y, M, D] = date.split('-').map(Number);
  const home = await get('https://www.kooora.com/');
  const hrefs = [...new Set([...home.matchAll(/href="([^"]*?(?:%D8%AC%D8%AF%D9%88%D9%84-%D9%85%D8%A8%D8%A7%D8%B1%D9%8A%D8%A7%D8%AA-%D8%A7%D9%84%D9%8A%D9%88%D9%85|جدول-مباريات-اليوم)[^"]*)"/g)].map(m => m[1]))];
  const rows = []; let used = null;
  for (const h of hrefs) {
    let slug; try { slug = decodeURIComponent(h); } catch (e) { continue; }
    const m = slug.match(/-(\d{1,2})-([^-\d]+)-(\d{4})-/);
    if (!m || +m[1] !== D || MONTHS[m[2]] !== M || +m[3] !== Y) continue;
    const url = h.startsWith('http') ? h : 'https://www.kooora.com' + h;
    const html = await get(url); used = url;
    const parts = html.split(/<h2[^>]*>/);
    for (const p of parts.slice(1)) {
      const league = dec(p.split('</h2>')[0]).replace(/\s*-\s*(الجولة|دور|المرحلة).*$/, '');
      for (const tr of p.split('<tr').slice(1)) {
        const tds = [...tr.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x => dec(x[1]));
        if (tds.length !== 4) continue;
        const teams = tds[0].split(' - ').map(s => s.trim());
        if (teams.length !== 2 || !teams[0] || !teams[1]) continue;
        rows.push({ league, home: teams[0], away: teams[1], time: tds[1], ch: tds[2], co: tds[3] });
      }
    }
    break;
  }
  return { url: used, rows };
}

async function filgoal(date) {
  const html = await get('https://www.filgoal.com/matches/?date=' + date);
  const rows = [];
  for (const b of html.split('class="mc-block"').slice(1)) {
    const league = dec((b.match(/<h6[^>]*>\s*<span>([\s\S]*?)<\/span>/) || [])[1]);
    for (const c of b.split('cin_cntnr').slice(1)) {
      const st = [...c.matchAll(/<strong>([\s\S]*?)<\/strong>/g)].map(x => dec(x[1]));
      if (st.length < 2) continue;
      const ch = dec((c.match(/fb_screen"><\/use><\/svg>([^<]*)</) || [])[1]);
      const t = c.match(/(\d\d-\d\d-\d{4})\s*-\s*(\d\d:\d\d)/);
      rows.push({ league, home: st[0], away: st[1], time: t ? t[2] : '', ch });
    }
  }
  return { rows };
}

// Yalla Shoot (ysscores.com, served via its api.madplay.app host): daily list + per-match channel/commentator.
async function yalla(date, covered) {
  const base = 'https://api.madplay.app/scores/_ys/ar/';
  const r1 = await fetch(base, { headers: { 'user-agent': UA } });
  if (!r1.ok) throw new Error('ys home ' + r1.status);
  const home = await r1.text();
  const tok = (home.match(/name="_token" content="([^"]+)"/) || [])[1];
  if (!tok) throw new Error('ys token');
  const cookies = (typeof r1.headers.getSetCookie === 'function' ? r1.headers.getSetCookie() : []).map(c => c.split(';')[0]).join('; ');
  const r2 = await fetch(base + 'match_date_to', {
    method: 'POST',
    headers: { 'user-agent': UA, 'content-type': 'application/x-www-form-urlencoded', 'x-csrf-token': tok, 'x-requested-with': 'XMLHttpRequest', cookie: cookies },
    body: new URLSearchParams({ get_date: date, favorite_status: 'no', match_status: 'all', order_status: 'time', champs_view: 'all', clear_c: 'yes' }),
  });
  if (!r2.ok) throw new Error('ys list ' + r2.status);
  const list = await r2.text();
  const matches = []; const seen = new Set();
  for (const m of list.matchAll(/href="\/scores\/_ys\/ar\/match\/(\d+)\/([^"]+)"([^>]*)>([\s\S]*?)<\/a>/g)) {
    const id = m[1]; if (seen.has(id)) continue; seen.add(id);
    const attrs = m[3];
    const hn = dec((attrs.match(/home_name="([^"]*)"/) || [])[1]);
    const an = dec((attrs.match(/away_name="([^"]*)"/) || [])[1]);
    if (!hn || !an) continue;
    const t = (m[4].match(/match-date">(\d\d:\d\d)/) || [])[1] || '';
    matches.push({ id, slug: m[2], home: hn, away: an, time: t });
  }
  const todo = matches.filter(x => !covered(x.home, x.away)).slice(0, 40);
  await Promise.allSettled(todo.map(async x => {
    try {
      const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 8000);
      const r = await fetch(base + 'match/' + x.id + '/' + x.slug, { headers: { 'user-agent': UA }, signal: ac.signal });
      clearTimeout(to);
      if (!r.ok) return;
      const h = await r.text();
      // Saudi First Division (دوري الدرجة الأولى) is not carried on the site; drop its fixtures at the source.
      const cm = h.match(/\/championship\/(\d+)\/([^"?]*)/);
      if (cm && (cm[1] === '89554' || /first-division/i.test(cm[2] || ''))) return;
      const i = h.indexOf('channel_popup">');
      if (i < 0) return;
      const seg = h.slice(i + 15, i + 1500);
      const chm = seg.match(/^([\s\S]*?)<\/a>/);
      let ch = dec(chm ? chm[1] : '');
      ch = ch.replace(/بي إن سبورتس?/g, 'beIN SPORTS').replace(/\s+/g, ' ').trim();
      if (/غير مدرج|تطبيق/.test(ch)) ch = '';
      let co = '';
      const com = seg.match(/\/commentator\/[^"]*"[^>]*>([\s\S]*?)<\/a>/);
      if (com) co = dec(com[1]);
      else { const ci = seg.indexOf('المعلق'); if (ci >= 0) co = dec(seg.slice(ci + 6)).split('  ')[0]; }
      co = co.trim();
      if (/غير مدرج/.test(co)) co = '';
      if (ch) x.ch = ch;
      if (co && co.length < 60) x.co = co;
    } catch (e) { /* skip this match */ }
  }));
  const rows = matches.filter(x => x.ch || x.co).map(x => ({ home: x.home, away: x.away, time: x.time, ch: x.ch || '', co: x.co || '' }));
  return { url: base + '?date=' + date, rows };
}

// Short in-process cache: the upstream scrapes (kooora + filgoal + yalla) take 6-17s, and the
// app aborts the call after a few seconds, which used to leave every channel badge blank.
const TVCACHE = global.__TVCACHE || (global.__TVCACHE = {});
const TVTTL = 180e3;   // serve a fresh-enough copy for 3 minutes
const TVSTALE = 900e3; // on upstream trouble, fall back to a copy up to 15 minutes old
// Fixtures that are announced but not in the 365 feed yet (the Super Cups). Same shape as the KV manual
// rows; both pages drop a manual row the moment the live feed carries the same match.
const MANUAL_FIXTURES = {
  '2027-02-02': [{ home: 'برشلونة', away: 'أتلتيكو مدريد', league: 'كأس السوبر الإسباني', time: '2027-02-02T21:00:00+02:00' }],
  '2027-02-03': [{ home: 'ريال سوسييداد', away: 'ريال مدريد', league: 'كأس السوبر الإسباني', time: '2027-02-03T21:00:00+02:00' }],
};
module.exports = async (req, res) => {
  const date = String((req.query && req.query.date) || '');
  res.setHeader('content-type', 'application/json; charset=utf-8');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { res.statusCode = 400; return res.end('{"error":"date=YYYY-MM-DD"}'); }
  const hit = TVCACHE[date];
  if (hit && Date.now() - hit.t < TVTTL) { res.setHeader('cache-control', 's-maxage=60'); return res.end(hit.b); }
  const out = { date, kooora: [], filgoal: [], ysscores: [], overrides: [], koooraUrl: null, ysUrl: null, errors: [] };
  const [k, f] = await Promise.allSettled([kooora(date), filgoal(date)]);
  if (k.status === 'fulfilled') { out.kooora = k.value.rows; out.koooraUrl = k.value.url; } else out.errors.push('kooora: ' + k.reason);
  if (f.status === 'fulfilled') out.filgoal = f.value.rows; else out.errors.push('filgoal: ' + f.reason);
  const covered = (hn, an) => [...out.kooora, ...out.filgoal].some(r => r.ch && ((simHit(r.home, hn) && simHit(r.away, an)) || (simHit(r.home, an) && simHit(r.away, hn))));
  try { const y = await yalla(date, covered); out.ysscores = y.rows; out.ysUrl = y.url; } catch (e) { out.errors.push('ysscores: ' + e); }
  let dyn = [];
  try { const { kvGet } = require('./_push.js'); const it = (await kvGet('tvover')) || {}; dyn = it[date] || []; } catch (e) { out.errors.push('tvover: ' + e); }
  const mergedOv = [...(OVERRIDES[date] || [])];
  for (const o of dyn) { const i = mergedOv.findIndex(x => x.home === o.home && x.away === o.away); if (i >= 0) mergedOv[i] = Object.assign({}, mergedOv[i], o); else mergedOv.push(o); }
  // Last-known-good cache: the ysscores feed drops rows when its day boundary shifts or a per-match fetch times out.
  // Keep every channel/commentator it has shown (Blob store) and serve them as lowest-priority overrides.
  let cached = [];
  try {
    const { kvGet, kvSet } = require('./_push.js');
    const cache = (await kvGet('tvcache')) || {};
    const list = cache[date] || (cache[date] = []);
    let changed = false;
    const seen = [...out.ysscores, ...out.kooora, ...out.filgoal].filter(r => r.home && r.away && (r.ch || r.co));
    for (const r of seen) {
      const k = r.home + '|' + r.away;
      let e = list.find(x => x.k === k);
      if (!e) { e = { k, home: r.home, away: r.away, ch: '', co: '' }; list.push(e); changed = true; }
      if (r.ch && e.ch !== r.ch.replace(/\s*HD$/i, '')) { e.ch = r.ch.replace(/\s*HD$/i, ''); changed = true; }
      if (r.co && e.co !== r.co) { e.co = r.co; changed = true; }
    }
    const lim = new Date(Date.now() - 4 * 864e5).toISOString().slice(0, 10);
    for (const k of Object.keys(cache)) if (k < lim) { delete cache[k]; changed = true; }
    if (changed) await kvSet('tvcache', cache);
    cached = list.filter(x => x.ch || x.co);
  } catch (e) { out.errors.push('tvcache: ' + e); }
  // The cache keeps spellings from whichever feed answered first ("فينيسا" vs "فينيزيا"), so an
  // entry that only exists in the cache can shadow a curated one for the same match. Compare
  // loosely and let the curated row win.
  const nk = s => String(s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, '').replace(/(.)\1+/g, '$1');
  for (const c of cached) {
    const dup = mergedOv.some(x => nk(x.home) === nk(c.home) && nk(x.away) === nk(c.away));
    if (!dup) mergedOv.push({ home: c.home, away: c.away, ch: c.ch, co: c.co });
  }
  out.overrides = mergedOv.map(o => { const r = { home: o.home, away: o.away, ch: o.ch || '', co: o.co || '' }; if (o.force) r.force = true; if (Array.isArray(o.more) && o.more.length) r.more = o.more.map(x => ({ ch: x.ch || '', co: x.co || '' })); return r; });
  out.manual = [...(MANUAL_FIXTURES[date] || []), ...dyn.filter(o => o.manual && o.manual.league && o.manual.time).map(o => ({ home: o.home, away: o.away, league: o.manual.league, time: o.manual.time }))];
  const empty = !out.kooora.length && !out.filgoal.length && !out.ysscores.length;
  const body = JSON.stringify(out);
  if (empty && hit && Date.now() - hit.t < TVSTALE) { res.setHeader('cache-control', 'no-store'); return res.end(hit.b); }
  if (!empty) TVCACHE[date] = { t: Date.now(), b: body };
  res.setHeader('cache-control', out.errors.length || empty ? 'no-store' : 's-maxage=45');
  res.end(body);
};