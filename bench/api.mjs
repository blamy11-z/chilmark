// Thin client for the Sign-Speak API. The key comes from SIGN_SPEAK_API_KEY and is never printed.
const BASE = 'https://api.sign-speak.com/v1';
const auth = { Authorization: `Bearer ${process.env.SIGN_SPEAK_API_KEY}` };
export async function call(path, body, raw = false) {
  for (let n = 0; ; n++) {
    let r; try { r = await fetch(BASE + path, body ? { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { headers: auth }); }
    catch (e) { if (n < 5) { await new Promise((s) => setTimeout(s, 1000 * 2 ** n)); continue; } throw e; }
    if ((r.status === 429 || r.status === 503) && n < 5) { await new Promise((s) => setTimeout(s, 1000 * (+r.headers.get('retry-after') || 2 ** n))); continue; }
    if (!r.ok) throw new Error(`${path} ${r.status} ${(await r.text()).slice(0, 300)}`);
    return raw ? Buffer.from(await r.arrayBuffer()) : r.json();
  }
}
export async function job(path, body, limitMs = 400000) {
  const t = Date.now(); let j = await call(path, body);
  while (!['completed', 'failed', 'canceled'].includes(j.status)) {
    if (Date.now() - t > limitMs) throw new Error(`${path} ${j.id} still ${j.status}`);
    await new Promise((s) => setTimeout(s, 4000)); j = await call(`${path}/${j.id}`);
  }
  if (j.status !== 'completed') throw new Error(`${path} ${j.status} ${JSON.stringify(j.error)}`);
  return { ...j, ms: Date.now() - t };
}
