// Local only (wrangler dev): passes a prompt or a sound file to Workers AI for the benchmark.
// Any web page open in a browser can reach 127.0.0.1, so a request needs the local secret in a custom header,
// must not come from a page (no Origin), and may only use the models of this benchmark.
const TEXT = ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/openai/gpt-oss-120b', '@cf/google/gemma-4-26b-a4b-it'];
const SOUND = ['@cf/openai/whisper-large-v3-turbo'];
const no = (status, error) => Response.json({ error }, { status });

export default { async fetch(req, env) {
  if (req.method !== 'POST') return no(405, 'POST only');
  if (!env.BENCH_SECRET || req.headers.get('x-bench-secret') !== env.BENCH_SECRET) return no(401, 'missing or wrong x-bench-secret');
  if (req.headers.has('origin')) return no(403, 'not for web pages');
  if (!/^application\/json\b/.test(req.headers.get('content-type') || '')) return no(415, 'application/json only');
  const { model, messages, audio } = await req.json().catch(() => ({}));
  if (!(audio ? SOUND : TEXT).includes(model)) return no(400, 'this model is not part of the benchmark');
  const t = Date.now();
  try {
    const r = await env.AI.run(model, audio ? { audio, language: 'en' } : { messages, temperature: 0, max_tokens: 900 });
    let text = r.text ?? r.response ?? r.choices?.[0]?.message?.content ?? null;
    if (text && typeof text === 'object') text = JSON.stringify(text);
    return Response.json({ ms: Date.now() - t, text, usage: r.usage });
  } catch (e) { return Response.json({ ms: Date.now() - t, error: String(e.message || e).slice(0, 300) }, { status: 502 }); }
} };
