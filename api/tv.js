const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const MONTHS = { 'يناير': 1, 'فبراير': 2, 'مارس': 3, 'ابريل': 4, 'أبريل': 4, 'إبريل': 4, 'مايو': 5, 'يونيو': 6, 'يوليو': 7, 'أغسطس': 8, 'اغسطس': 8, 'سبتمبر': 9, 'أكتوبر': 10, 'اكتوبر': 10, 'نوفمبر': 11, 'ديسمبر': 12 };
const dec = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
// A commentator name the user permanently excluded (16 Dec). Whatever a source prints, it must
// never reach a row: drop that commentator and keep the channel.
const BANNED_CO = /الطيب/;
const PLACEHOLDER_CO = /^(?:يحدد لاحق|لم يحدد|غير محدد|لم يعرف|tbd|tba|to be (?:announced|determined)|[-—–?]+)/i;
const cleanCo = s => { const t = String(s || '').trim(); if (!t) return ''; if (BANNED_CO.test(t)) return ''; if (PLACEHOLDER_CO.test(t)) return ''; return s; };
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
  ],
  '2026-12-16': [
    { force: true, home: 'خيلديرس فينيندالسة', away: 'فاينورد', ch: 'دبي الرياضية 1', co: 'سلطان اليعقوبي' },
    { force: true, home: 'آيندهوفن', away: 'فيتيسه آرنهم', ch: 'دبي الرياضية', co: 'محمد البدواوي' },
    { home: 'الشرقية إنبي', away: 'طلائع الجيش', ch: 'ON Sport MAX', co: 'محمد الغياتي' },
    { home: 'المصري', away: 'غزل المحلة', ch: 'ON Sport', co: 'محمد مصطفى عفيفي' },
    { home: 'المقاولون العرب', away: 'مودرن سبورت', ch: 'ON Sport', co: 'طارق الأدور' },
  ],
};



// Kooora writes one «القنوات الناقلة» article per notable match, and that article names every
// broadcaster carrying it — including the Asian and Gulf competitions its daily table leaves out.
// The competitions listed here are read from that article, so their fixtures fill themselves
// instead of waiting for someone to send a screenshot. Add a competition by its 365 id and the
// kooora competition page URL; nothing else is needed.
const KOORA_COMP = {
  '623': 'https://www.kooora.com/%D9%83%D8%B1%D8%A9-%D8%A7%D9%84%D9%82%D8%AF%D9%85/%D9%85%D8%B3%D8%A7%D8%A8%D9%82%D8%A9/%D8%AF%D9%88%D8%B1%D9%8A-%D8%A3%D8%A8%D8%B7%D8%A7%D9%84-%D8%A3%D8%B3%D9%8A%D8%A7-%D8%A7%D9%84%D9%86%D8%AE%D8%A8%D8%A9/1fedahp0rws09tj451onten8r',
  '568': 'https://www.kooora.com/%D9%83%D8%B1%D8%A9-%D9%82%D8%AF%D9%85/%D9%85%D8%B3%D8%A7%D8%A8%D9%82%D8%A9/%D8%AF%D9%88%D8%B1%D9%8A-%D8%A3%D8%A8%D8%B7%D8%A7%D9%84-%D8%A2%D8%B3%D9%8A%D8%A7-2/e6vzdkz6l236s9p288mharefy',
};
const CHWORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
function chNorm(s) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  // as-goal prints the channels in Arabic script; turn them into the spellings the site draws.
  s = s.replace(/^بي\s*إن\s*سبورت\s*/i, 'beIN SPORTS ').replace(/^بي\s*ان\s*سبورت\s*/i, 'beIN SPORTS ')
       .replace(/^أون\s*سبورت\s*/i, 'ON Sport ').replace(/^اون\s*سبورت\s*/i, 'ON Sport ')
       .replace(/^الكأس\s*/i, 'الكأس ').replace(/^الكاس\s*/i, 'الكأس ')
       .replace(/\s+/g, ' ').trim();
  s = s.replace(/^(ON Sport)\s*ماكس$/i, '$1 MAX').replace(/^(ON Sport)\s*بلس$/i, '$1 PLUS');
  let m = s.match(/^be\s*in\s*sports?\s*(?:mena\s*)?(\d{1,2})$/i);
  if (m) return 'beIN SPORTS ' + m[1];
  m = s.match(/^alkass\s*(?:channel\s*)?([a-z]+|\d+)$/i);
  if (m) { const w = m[1].toLowerCase(); const n = CHWORDS[w] || (/^\d+$/.test(w) ? w : ''); return 'الكأس' + (n ? ' ' + n : ''); }
  return s;
}
async function koooraArticles(date) {
  const rows = [];
  let games = [];
  try {
    const { jget, B365, Q365 } = require('./_push.js');
    const [Y, M, D] = date.split('-');
    const d = await jget(`${B365}/games/allscores/?${Q365}&sports=1&startDate=${D}/${M}/${Y}&endDate=${D}/${M}/${Y}&onlyMajorGames=false`);
    games = (d.games || []).filter(g => g && KOORA_COMP[g.competitionId]);
  } catch (e) { return rows; }
  if (!games.length) return rows;
  for (const cid of [...new Set(games.map(g => g.competitionId))]) {
    let page = '';
    try { page = await get(KOORA_COMP[cid]); } catch (e) { continue; }
    const flat = page.split('\\"').join('"').split('&quot;').join('"');
    const arts = [...flat.matchAll(/"url":"(\/[^"]+)"[^}]{0,400}?"name":"([^"]+)"/g)].map(m => ({ url: m[1], name: m[2] }));
    for (const g of games.filter(x => x.competitionId === cid)) {
      const hn = g.homeCompetitor && g.homeCompetitor.name, an = g.awayCompetitor && g.awayCompetitor.name;
      if (!hn || !an) continue;
      const art = arts.find(a => /القنوات الناقلة/.test(a.name) && a.name.includes(hn) && a.name.includes(an));
      if (!art) continue;
      try {
        const aurl = /^\/(%D9%83|ك)/.test(art.url) ? art.url : '/%D9%83%D8%B1%D8%A9-%D8%A7%D9%84%D9%82%D8%AF%D9%85' + art.url;
        const h = await get('https://www.kooora.com' + aurl);
        const txt = dec(h.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' '));
        const segs = txt.split('شاهد على ').slice(1);
        const chs = [];
        for (const seg of segs) {
          const m = seg.match(/^([A-Za-z][A-Za-z0-9 .]{1,28})/);
          if (!m) continue;
          const c = chNorm(m[1]);
          if (c && !chs.includes(c)) chs.push(c);
        }
        if (!chs.length) continue;
        const row = { home: hn, away: an, ch: chs[0] };
        if (chs.length > 1) row.more = chs.slice(1).map(c => ({ ch: c }));
        rows.push(row);
      } catch (e) { /* skip this match */ }
    }
  }
  return rows;
}


// as-goal publishes one page a day with every match, its channel and its commentator, in Arabic.
// It covers the Asian and Gulf competitions the kooora daily table skips, so it is the source
// that fills the commentator for those fixtures.
async function asgoal(date) {
  const rows = [];
  const html = await get('https://as-goal.net/commentators-channels/');
  const dayStart = Date.parse(date + 'T00:00:00+02:00') / 1000;
  const dayEnd = dayStart + 86400;
  for (const b of html.split('<div class="dlhc-lg">').slice(1)) {
    for (const m of b.split('<a class="dlhc-m').slice(1)) {
      const ts = +(((m.match(/data-ts="(\d+)"/) || [])[1]) || 0);
      if (!ts || ts < dayStart || ts >= dayEnd) continue;
      const grab = re => { const x = m.match(re); return x ? dec(x[1]) : ''; };
      const home = grab(/<span class="dlhc-t">[\s\S]{0,300}?<b><span data-lang="ar">([^<]+)</);
      const away = grab(/<span class="dlhc-t dlhc-t-a">[\s\S]{0,300}?<b><span data-lang="ar">([^<]+)</);
      if (!home || !away) continue;
      const fields = [...m.matchAll(/<span class="dlhc-f-i">[\s\S]{0,400}?<span data-lang="ar">([^<]+)<\/span>/g)].map(x => dec(x[1]));
      const ch = chNorm(fields[0] || '');
      const co = fields[1] || '';
      if (!ch && !co) continue;
      rows.push({ home, away, ch, co });
    }
  }
  return rows;
}

// Feeds print kickoff times as 12-hour clock with a م/ص marker; keep the afternoon/evening part.
const t24 = s => {
  const m = String(s || '').match(/(\d{1,2}):(\d\d)\s*(<i[^>]*>([^<]*)<\/i>|م|ص|pm|am|PM|AM)?/);
  if (!m) return String(s || '').trim();
  let hh = +m[1]; const mm = m[2]; const mer = (m[4] || m[3] || '').replace(/<[^>]+>/g, '').trim();
  if (/^(م|pm|PM|Pm)$/.test(mer) && hh < 12) hh += 12;
  else if (/^(ص|am|AM|Am)$/.test(mer) && hh === 12) hh = 0;
  return String(hh).padStart(2, '0') + ':' + mm;
};
const mins = s => { const m = /^(\d{1,2}):(\d\d)$/.exec(String(s || '').trim()); return m ? (+m[1]) * 60 + (+m[2]) : null; };
const hm = v => { const t = ((v % 1440) + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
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
        rows.push({ league, home: teams[0], away: teams[1], time: t24(tds[1]), ch: tds[2], co: tds[3] });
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
    const t = t24((m[4].match(/match-date">([\s\S]{0,80}?)<\/b>/) || [])[1] || '');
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
  // Yalla Shoot's clock runs an hour behind Cairo; take the offset from Filgoal's kickoffs when the
  // same match is listed in both, so it follows Cairo's DST instead of a fixed number.
  try {
    const diffs = {};
    for (const r of out.ysscores) {
      const a = mins(r.time); if (a == null) continue;
      const f2 = out.filgoal.find(x => (simHit(x.home, r.home) && simHit(x.away, r.away)) || (simHit(x.home, r.away) && simHit(x.away, r.home)));
      const b = f2 && mins(f2.time); if (b == null) continue;
      let d = b - a; while (d < -720) d += 1440; while (d > 720) d -= 1440;
      diffs[d] = (diffs[d] || 0) + 1;
    }
    const top = Object.keys(diffs).sort((x, y) => diffs[y] - diffs[x])[0];
    const off = top == null ? 60 : +top;
    out.ysscores = out.ysscores.map(r => { const a = mins(r.time); return a == null ? r : Object.assign({}, r, { time: hm(a + off) }); });
  } catch (e) { out.errors.push('ystime: ' + e); }
  let dyn = [];
  try { const { kvGet } = require('./_push.js'); const it = (await kvGet('tvover')) || {}; dyn = it[date] || []; } catch (e) { out.errors.push('tvover: ' + e); }
  const mergedOv = [...(OVERRIDES[date] || [])];
  const nk = s => String(s || '').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, '').replace(/(.)\1+/g, '$1');
  for (const o of dyn) { const i = mergedOv.findIndex(x => x.home === o.home && x.away === o.away); if (i >= 0) mergedOv[i] = Object.assign({}, mergedOv[i], o); else mergedOv.push(o); }
  // Fixtures in the competitions the daily table skips (Asian, Gulf): as-goal gives the
  // channel and the commentator, kooora's per-match article adds the other broadcasters.
  let kart = [];
  try { kart = await koooraArticles(date); } catch (e) { out.errors.push('kart: ' + e); }
  try {
    for (const a of await asgoal(date)) {
      const k = kart.find(x => nk(x.home) === nk(a.home) && nk(x.away) === nk(a.away));
      if (k) {
        const extra = [k.ch].concat((k.more || []).map(x => x.ch)).filter(Boolean).filter(c => nk(c) !== nk(a.ch));
        if (extra.length) a.more = extra.map(c => ({ ch: c }));
      }
      if (!mergedOv.some(x => nk(x.home) === nk(a.home) && nk(x.away) === nk(a.away))) mergedOv.push(a);
    }
  } catch (e) { out.errors.push('asgoal: ' + e); }
  for (const k of kart) { if (!mergedOv.some(x => nk(x.home) === nk(k.home) && nk(x.away) === nk(k.away))) mergedOv.push(k); }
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
  for (const c of cached) {
    const dup = mergedOv.some(x => nk(x.home) === nk(c.home) && nk(x.away) === nk(c.away));
    if (!dup) mergedOv.push({ home: c.home, away: c.away, ch: c.ch, co: c.co });
  }
  out.overrides = mergedOv.map(o => { const r = { home: o.home, away: o.away, ch: o.ch || '', co: o.co || '' }; if (o.force) r.force = true; if (Array.isArray(o.more) && o.more.length) r.more = o.more.map(x => ({ ch: x.ch || '', co: x.co || '' })); return r; });
  out.manual = [...(MANUAL_FIXTURES[date] || []), ...dyn.filter(o => o.manual && o.manual.league && o.manual.time).map(o => ({ home: o.home, away: o.away, league: o.manual.league, time: o.manual.time }))];
  // Fixtures the user wants off the site entirely (feeds, overrides and manual rows alike).
  const BLOCKED_FIXTURES = [['الكويت', 'التضامن'], ['سيلتا فيجو', 'ديبورتيفو ألافيس']];
  const BLOCKED_FEEDS_ONLY = [['تشيلسي', 'نيوكاسل يونايتد'], ['الظفرة', 'عجمان']];
  try {
    const blocked = (h, a) => BLOCKED_FIXTURES.some(([bh, ba]) => nk(h) === nk(bh) && nk(a) === nk(ba));
    const blockedFeed = (h, a) => blocked(h, a) || BLOCKED_FEEDS_ONLY.some(([bh, ba]) => nk(h) === nk(bh) && nk(a) === nk(ba));
    out.kooora = out.kooora.filter(r => !blockedFeed(r.home, r.away));
    out.filgoal = out.filgoal.filter(r => !blockedFeed(r.home, r.away));
    out.ysscores = out.ysscores.filter(r => !blockedFeed(r.home, r.away));
    out.overrides = out.overrides.filter(r => !blocked(r.home, r.away));
    out.manual = out.manual.filter(r => !blocked(r.home, r.away));
  } catch (e) { out.errors.push('blocked: ' + e); }
  const empty = !out.kooora.length && !out.filgoal.length && !out.ysscores.length;
  for (const arr of [out.kooora, out.filgoal, out.ysscores, out.overrides]) {
    for (const r of arr) { if (r && r.co) r.co = cleanCo(r.co); if (r && Array.isArray(r.more)) for (const m of r.more) if (m && m.co) m.co = cleanCo(m.co); }
  }
  const body = JSON.stringify(out);
  if (empty && hit && Date.now() - hit.t < TVSTALE) { res.setHeader('cache-control', 'no-store'); return res.end(hit.b); }
  if (!empty) TVCACHE[date] = { t: Date.now(), b: body };
  res.setHeader('cache-control', out.errors.length || empty ? 'no-store' : 's-maxage=45');
  res.end(body);
};