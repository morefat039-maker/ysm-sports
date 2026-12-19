// Standalone Node host for the ysm-sports site (same code as the Vercel version).
const http = require('http'), fs = require('fs'), path = require('path'), url = require('url');
const ROOT = __dirname, PORT = process.env.PORT || 3000;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.mjs': 'application/javascript; charset=utf-8', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon' };
function shim(res) {
  res.status = c => { res.statusCode = c; return res; };
  res.json = o => { if (!res.getHeader('content-type')) res.setHeader('content-type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); return res; };
  res.send = b => { res.end(typeof b === 'object' && !Buffer.isBuffer(b) ? JSON.stringify(b) : b); return res; };
  return res;
}
async function callApi(name, req, res, query) {
  const f = path.join(ROOT, 'api', name + '.js');
  if (name.startsWith('_') || !fs.existsSync(f)) { res.statusCode = 404; return res.end('not found'); }
  req.query = query; shim(res);
  try { await require(f)(req, res); } catch (e) { if (!res.headersSent) { res.statusCode = 500; res.end(String(e && e.message || e)); } }
}
http.createServer(async (req, res) => {
  const u = url.parse(req.url, true); let p = decodeURIComponent(u.pathname);
  if (p.startsWith('/api/')) return callApi(p.slice(5).replace(/\/$/, ''), req, res, u.query);
  let f = path.join(ROOT, p);
  if (!f.startsWith(ROOT)) { res.statusCode = 403; return res.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream');
  const rel = f.slice(ROOT.length).split(path.sep).join('/');
  if (rel.startsWith('/poster/bgr/')) {
    // content-hashed model/wasm files never change; .mjs is not hashed so keep it short-lived
    res.setHeader('cache-control', path.extname(f) ? 'public, max-age=86400' : 'public, max-age=31536000, immutable');
  } else if (rel.startsWith('/logo/') || rel.startsWith('/ch/') || rel.startsWith('/poster/bg/')) {
    res.setHeader('cache-control', 'public, max-age=86400');
  }
  if (/sw\.js$|\.html$/.test(f)) res.setHeader('cache-control', 'no-cache');
  fs.createReadStream(f).pipe(res);
}).listen(PORT, () => console.log('ysm-sports on', PORT));
// Replaces the Vercel crons: push-tick every 5 min, press-update twice a day.
const S = process.env.TICK_SECRET || '';
const self = p => http.get({ host: '127.0.0.1', port: PORT, path: p }, r => r.resume()).on('error', () => {});
setInterval(() => self('/api/push-tick?s=' + S), 5 * 60e3);
setInterval(() => { const h = new Date().getUTCHours(); if (h === 11 || h === 15) self('/api/press-update?s=' + S); }, 60 * 60e3);

// keep-alive for free hosts that sleep after idle (Render sets RENDER_EXTERNAL_URL)
if (process.env.RENDER_EXTERNAL_URL) {
  setInterval(() => { fetch(process.env.RENDER_EXTERNAL_URL + '/api/tv').catch(() => {}); }, 10 * 60 * 1000);
}
