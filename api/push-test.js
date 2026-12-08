const { ecItems, sendAll } = require('./_push');

module.exports = async (req, res) => {
  if ((req.query || {}).s !== process.env.TICK_SECRET) return res.status(403).json({ ok: false });
  try {
    const items = await ecItems();
    const subs = items.subs || [];
    const dead = await sendAll(subs, { title: 'إشعارات YSM شغالة ✅', body: 'هتوصلك أهداف الأهلي والريال هنا', tag: 'test', url: '/' });
    res.json({ ok: true, sent: subs.length, dead });
  } catch (e) { res.status(200).json({ ok: false, err: String(e) }); }
};
