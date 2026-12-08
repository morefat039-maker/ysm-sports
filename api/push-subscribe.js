const { ecItems, ecSet } = require('./_push');

async function readBody(req) {
  if (req.body) return req.body;
  let b = '';
  for await (const c of req) b += c;
  try { return JSON.parse(b || '{}'); } catch (e) { return {}; }
}

module.exports = async (req, res) => {
  try {
    if (req.method === 'POST') {
      const body = await readBody(req);
      const sub = body.subscription;
      if (!sub || !sub.endpoint || !sub.keys) return res.status(400).json({ ok: false, err: 'bad subscription' });
      const items = await ecItems();
      const subs = (items.subs || []).filter(x => x.endpoint !== sub.endpoint);
      subs.push({ endpoint: sub.endpoint, keys: sub.keys, ts: Date.now() });
      await ecSet('subs', subs);
      return res.json({ ok: true, count: subs.length });
    }
    if (req.method === 'DELETE') {
      const body = await readBody(req);
      const items = await ecItems();
      const subs = (items.subs || []).filter(x => x.endpoint !== body.endpoint);
      await ecSet('subs', subs);
      return res.json({ ok: true, count: subs.length });
    }
    res.status(405).end();
  } catch (e) { res.status(200).json({ ok: false, err: String(e) }); }
};
