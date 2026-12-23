// Local only (wrangler dev): passes a prompt or a sound file to Workers AI for the benchmark.
export default { async fetch(req, env) {
  const { model, messages, audio } = await req.json();
  const t = Date.now();
  try {
    const r = await env.AI.run(model, audio ? { audio, language: 'en' } : { messages, temperature: 0, max_tokens: 900 });
    let text = r.text ?? r.response ?? r.choices?.[0]?.message?.content ?? null;
    if (text && typeof text === 'object') text = JSON.stringify(text);
    return Response.json({ ms: Date.now() - t, text, usage: r.usage });
  } catch (e) { return Response.json({ ms: Date.now() - t, error: String(e.message || e).slice(0, 300) }, { status: 502 }); }
} };
