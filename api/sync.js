// Dong bo tien do hoc qua Supabase. Bien moi truong: ACCESS_CODE, SYNC_URL.
const crypto = require('crypto');
const h = (s) => crypto.createHash('sha256').update(String(s)).digest();
let cache = {};
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (c, e) => res.status(c).json({ error: e });
  if (req.method !== 'POST') return fail(405, 'method');
  const code = (process.env.ACCESS_CODE || '').trim(), url = process.env.SYNC_URL || '';
  if (!code || !url) return fail(503, 'no_setup');
  let given = '';
  try { given = decodeURIComponent(req.headers['x-code'] || ''); } catch (e) {}
  if (!crypto.timingSafeEqual(h(given), h(code))) { await new Promise((r) => setTimeout(r, 800)); return fail(401, 'bad_code'); }
  const b = req.body || {};
  if (b.a !== 'get' && b.a !== 'put') return fail(400, 'bad_request');
  // khoa dong bo suy ra tu ma truy cap, khong gui ma that sang Supabase
  if (cache.code !== code) cache = { code, key: crypto.pbkdf2Sync(code, 'phong-luyen-tieng-phap/sync/1', 300000, 32, 'sha256').toString('hex') };
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-sync-key': cache.key }, body: JSON.stringify({ a: b.a, rev: b.rev, data: b.data }) });
    const d = await r.json().catch(() => ({ error: 'db' }));
    return res.status(r.ok ? 200 : r.status === 403 ? 403 : 502).json(d);
  } catch (e) { return fail(502, 'network'); }
};
