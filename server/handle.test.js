import test from 'node:test'; import assert from 'node:assert/strict';
import { handle, seal, READ_SECONDS } from './handle.js'; import { DAY, VISITOR } from './limits.js';
const HOST = 'https://chilmark.test', LINES = ['I am allergic to penicillin.', 'I do not want the surgery.'];
function world({ ai = async () => ({ response: '{"about":[]}' }), net = async () => new Response('{}'), count = {}, now = 1_798_000_000_000 } = {}) {
  const store = new Map(Object.entries(count)), calls = [], later = [];
  return { store, calls, later, env: { AI: { run: ai }, COUNT: { get: async (k) => store.get(k) ?? null, put: async (k, v) => store.set(k, v) }, SIGN_SPEAK_API_KEY: 'KEY-NEVER-SHOWN', SALT: 'salt' },
    io: { now: () => now, fetch: async (u, i) => { calls.push([u, i]); return net(u, i); }, sleep: async () => {}, later: (p) => later.push(p) } };
}
const post = (path, body, h = {}) => new Request(`${HOST}/api/${path}`, { method: 'POST', headers: { Origin: HOST, ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...h }, body: body instanceof FormData ? body : JSON.stringify(body) });
const form = (o) => { const f = new FormData(); f.set('lines', JSON.stringify(o.lines ?? LINES)); if (o.text !== undefined) f.set('text', o.text); if (o.audio) f.set('audio', new Blob([new Uint8Array(o.audio)], { type: 'audio/wav' }), 'a.wav'); return f; };
const brain = (about, differences, heard) => async (model, p) => model.includes('whisper') ? { text: heard } : /numbered list/.test(p.messages[0].content) ? { response: JSON.stringify({ about }) } : { response: JSON.stringify({ differences }) };

test('a wrong sentence comes back with its line and the words that differ', async () => {
  const w = world({ ai: brain([2], [{ kind: 'softened', signed: 'do not want', voiced: 'am not sure about' }], 'I am not sure about the surgery.') });
  const r = await (await handle(post('hear', form({ audio: 900 })), w.env, w.io)).json();
  assert.equal(r.heard, 'I am not sure about the surgery.'); assert.equal(r.hits[0].line, 1); assert.equal(r.hits[0].verdict, 'different');
});
test('silence that Whisper filled with "Thank you." is dropped before any check', async () => {
  let asked = 0; const w = world({ ai: async (m) => { if (!m.includes('whisper')) asked++; return { text: 'Thank you.' }; } });
  assert.deepEqual(await (await handle(post('hear', form({ audio: 900 })), w.env, w.io)).json(), { heard: '', hits: [], unread: false }); assert.equal(asked, 0);
});
test('an answer that cannot be read is "unread", never a tick', async () => { const w = world({ ai: async () => ({ response: 'sorry' }) }); const r = await (await handle(post('hear', form({ text: 'I have a penicillin allergy.' })), w.env, w.io)).json(); assert.deepEqual([r.hits.length, r.unread], [0, true]); });
test('other sites, other methods and unknown paths are refused', async () => {
  const w = world(); assert.equal((await handle(post('speak', { text: 'hi' }, { Origin: 'https://evil.test' }), w.env, w.io)).status, 403); assert.equal((await handle(new Request(HOST + '/api/speak'), w.env, w.io)).status, 405); assert.equal((await handle(post('admin', {}), w.env, w.io)).status, 404); assert.equal(w.calls.length, 0);
});
test('a bad request does not use up the day', async () => { const w = world(); for (const b of [{}, { text: ' ' }, { text: 'a'.repeat(999) }]) assert.equal((await handle(post('speak', b), w.env, w.io)).status, 400); assert.equal(w.store.size, 0); });
test('the day and the visitor both have an end, and a broken counter closes the door', async () => {
  const d = new Date(1_798_000_000_000).toISOString().slice(0, 10), w = world({ count: { [`day:${d}:speak`]: String(DAY.speak) } }), r = await handle(post('speak', { text: 'hi' }), w.env, w.io);
  assert.equal(r.status, 429); assert.match((await r.json()).error.message, /back tomorrow/);
  const v = world({ net: async () => new Response('mp3') }); for (let i = 0; i < VISITOR.speak; i++) assert.equal((await handle(post('speak', { text: 'hi' }), v.env, v.io)).status, 200); assert.equal((await handle(post('speak', { text: 'hi' }), v.env, v.io)).status, 429);
  const x = world(); x.env.COUNT.get = async () => { throw new Error('down'); }; assert.equal((await handle(post('speak', { text: 'hi' }), x.env, x.io)).status, 503); assert.equal(x.calls.length, 0);
});
test('no address is stored, only a hash that changes with the day', async () => { const w = world({ net: async () => new Response('mp3') }); await handle(post('speak', { text: 'hi' }, { 'CF-Connecting-IP': '203.0.113.9' }), w.env, w.io); assert.ok(![...w.store.keys()].join().includes('203.0.113.9')); assert.equal(w.store.size, 2); });
test('the camera pass hides the Sign-Speak secret, and the server hangs up by itself', async () => {
  const w = world({ net: async (u, i) => u.endsWith('client_secrets') ? Response.json({ client_secret: { value: 's8k_cs_HIDDEN' }, ice_servers: [{ urls: ['stun:x'] }] }) : i.method === 'DELETE' ? new Response(null, { status: 204 }) : new Response('v=0 answer', { status: 201, headers: { Location: '/v1/realtime/calls/call_1' } }) });
  const c = await (await handle(post('camera', {}), w.env, w.io)).json(); assert.ok(!JSON.stringify(c).includes('HIDDEN')); assert.ok(!atob(c.pass).includes('HIDDEN'));
  const r = await handle(post('call', { sdp: 'v=0 offer', pass: c.pass }), w.env, w.io), b = await r.json(); assert.equal(b.sdp, 'v=0 answer'); assert.equal(b.seconds, READ_SECONDS); assert.ok(READ_SECONDS < 30);
  assert.equal(w.calls[1][1].headers.Authorization, 'Bearer s8k_cs_HIDDEN'); await Promise.all(w.later); assert.deepEqual([w.calls.at(-1)[0], w.calls.at(-1)[1].method], ['https://api.sign-speak.com/v1/realtime/calls/call_1', 'DELETE']);
});
test('an old, broken or foreign pass does not open a call', async () => {
  const w = world(); for (const pass of ['', 'zzz', await seal(w.env, 'x', w.io.now() - 1), await seal({ SALT: 'other' }, 'x', w.io.now() + 9e6)]) assert.equal((await handle(post('call', { sdp: 'v=0', pass }), w.env, w.io)).status, 400); assert.equal(w.calls.length, 0);
});
test('errors never carry the key or the words of a visitor', async () => { const w = world({ net: async () => new Response('KEY-NEVER-SHOWN', { status: 500 }) }), t = await (await handle(post('speak', { text: 'my private line' }), w.env, w.io)).text(); assert.ok(!/KEY|private/.test(t)); assert.match(t, /Try again/); });
test('too many lines, long lines and huge sounds are refused', async () => { const w = world(); for (const f of [form({ lines: [], text: 'x' }), form({ lines: Array(9).fill('a'), text: 'x' }), form({ lines: ['a'.repeat(200)], text: 'x' }), form({})]) assert.equal((await handle(post('hear', f), w.env, w.io)).status, 400); assert.equal((await handle(post('hear', form({ audio: 800_000 })), w.env, w.io)).status, 413); });
test('one dropped request to the model is tried again, two give an honest answer', async () => {
  let n = 0; const good = brain([1], [], 'I have a penicillin allergy.'), once = world({ ai: async (...a) => { if (n++ === 0) throw new Error('AiError'); return good(...a); } }), r = await (await handle(post('hear', form({ audio: 900 })), once.env, once.io)).json(); assert.equal(r.hits[0].verdict, 'same');
  const never = world({ ai: async () => { throw new Error('AiError'); } }), x = await handle(post('hear', form({ audio: 900 })), never.env, never.io); assert.equal(x.status, 503); assert.match((await x.json()).error.message, /once more/);
});
test('a busy second in the counter gets a second try', async () => { const w = world({ net: async () => new Response('mp3') }), put = w.env.COUNT.put; let n = 0; w.env.COUNT.put = async (...a) => { if (n++ === 0) throw new Error('429'); return put(...a); }; assert.equal((await handle(post('speak', { text: 'hi' }), w.env, w.io)).status, 200); assert.equal(w.store.size, 2); });
