// Goi DeepSeek. Bien moi truong: DEEPSEEK_API_KEY, ACCESS_CODE.
const crypto = require('crypto');
const h = (s) => crypto.createHash('sha256').update(String(s)).digest();
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const fail = (c, e) => res.status(c).json({ error: e });
  if (req.method !== 'POST') return fail(405, 'method');
  const code = (process.env.ACCESS_CODE || '').trim(), key = (process.env.DEEPSEEK_API_KEY || '').trim();
  if (!code) return fail(503, 'no_setup');
  let given = '';
  try { given = decodeURIComponent(req.headers['x-code'] || ''); } catch (e) {}
  if (!crypto.timingSafeEqual(h(given), h(code))) { await new Promise((r) => setTimeout(r, 800)); return fail(401, 'bad_code'); }
  if (!key) return fail(503, 'no_key');
  const b = req.body || {};
  if (!Array.isArray(b.m) || !b.m.length || JSON.stringify(b).length > 60000) return fail(400, 'bad_request');
  const messages = [{ role: 'system', content: String(b.s || '') }].concat(b.m.slice(-24).map((x) => ({ role: x.role === 'assistant' ? 'assistant' : 'user', content: String(x.content) })));
  const body = { model: 'deepseek-flash', messages, max_tokens: 8000, thinking: { type: 'disabled' } };
  if (b.j) body.response_format = { type: 'json_object' };
  try {
    const r = await fetch('https://api.deepseek.com/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) return fail(502, r.status === 401 ? 'bad_key' : r.status === 402 ? 'no_money' : r.status === 429 ? 'busy' : 'deepseek_' + r.status);
    return res.status(200).json({ text: d.choices?.[0]?.message?.content || '' });
  } catch (e) { return fail(502, 'network'); }
};
