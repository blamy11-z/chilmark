import test from 'node:test'; import assert from 'node:assert/strict';
import { handle, seal, READ_SECONDS } from './handle.js'; import { DAY, VISITOR, network } from './limits.js'; import { Count } from './count.js'; import { wav } from '../site/voice.js';
const HOST = 'https://chilmark.test', LINES = ['I am allergic to penicillin.', 'I do not want the surgery.'];
function world({ ai = async () => ({ response: '{"about":[]}' }), net = async () => new Response('{}'), count = {}, now = 1_798_000_000_000 } = {}) {
  const store = new Map(Object.entries(count)), calls = [], later = [], slow = () => new Promise((r) => setTimeout(r, 1));
  const room = new Count({ get: async (k) => { await slow(); return store.get(k); }, put: async (o) => { await slow(); for (const [k, v] of Object.entries(o)) store.set(k, v); } });
  return { store, calls, later, env: { AI: { run: ai }, COUNT: { idFromName: (n) => n, get: () => room }, SIGN_SPEAK_API_KEY: 'KEY-NEVER-SHOWN', SALT: 'salt' },
    io: { now: () => now, fetch: async (u, i) => { calls.push([u, i]); return net(u, i); }, sleep: async () => {}, later: (p) => later.push(p) } };
}
const post = (path, body, h = {}) => new Request(`${HOST}/api/${path}`, { method: 'POST', headers: { Origin: HOST, ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...h }, body: body instanceof FormData ? body : JSON.stringify(body) });
const form = (o) => { const f = new FormData(); f.set('lines', JSON.stringify(o.lines ?? LINES)); if (o.text !== undefined) f.set('text', o.text); if (o.after) f.set('after', JSON.stringify(o.after)); if (o.asked) f.set('asked', o.asked); if (o.audio) f.set('audio', o.audio instanceof Blob ? o.audio : wav(new Float32Array(o.audio * 16), 16000), 'a.wav'); return f; };   // audio: milliseconds
const brain = (about, differences, heard) => async (model, p) => model.includes('whisper') ? { text: heard } : /numbered list/.test(p.messages[0].content) ? { response: JSON.stringify({ about }) } : { response: JSON.stringify({ differences }) };

test('a wrong sentence comes back with its line and the words that differ', async () => {
  const w = world({ ai: brain([2], [{ kind: 'softened', signed: 'do not want', voiced: 'am not sure about' }], 'I am not sure about the surgery.') });
  const r = await (await handle(post('hear', form({ audio: 900 })), w.env, w.io)).json();
  assert.equal(r.heard, 'I am not sure about the surgery.'); assert.equal(r.hits[0].line, 1); assert.equal(r.hits[0].verdict, 'different');
});
test('silence that Whisper filled with "Thank you." is dropped before any check', async () => {
  let asked = 0; const w = world({ ai: async (m) => { if (!m.includes('whisper')) asked++; return { text: 'Thank you.' }; } });
  assert.deepEqual(await (await handle(post('hear', form({ audio: 900 })), w.env, w.io)).json(), { heard: '', unread: false, doubt: [], other: false, loose: '', hits: [] }); assert.equal(asked, 0);
});
test('a comparison with invented quotes comes back as "unread", and a question from the doctor as "other"', async () => {
  const bad = world({ ai: brain([1], [{ kind: 'changed', signed: 'aspirin', voiced: 'ibuprofen' }]) }), r = await (await handle(post('hear', form({ text: 'I have a penicillin allergy.' })), bad.env, bad.io)).json(); assert.deepEqual([r.hits.length, r.unread, r.doubt], [0, true, [0]]);
  const q = 'Are you allergic to penicillin?', doc = world({ ai: async (m, p) => ({ response: /Cut the words/.test(p.messages[0].content) ? JSON.stringify({ statements: [{ text: q, who: 'other' }] }) : '{"about":[1]}' }) }), o = await (await handle(post('hear', form({ text: q })), doc.env, doc.io)).json(); assert.deepEqual([o.hits.length, o.other, o.unread], [0, true, false]);
});
test('an answer that cannot be read is "unread", never a tick', async () => { const w = world({ ai: async () => ({ response: 'sorry' }) }); const r = await (await handle(post('hear', form({ text: 'I have a penicillin allergy.' })), w.env, w.io)).json(); assert.deepEqual([r.hits.length, r.unread], [0, true]); });
test('other sites, other methods and unknown paths are refused', async () => {
  const w = world(); assert.equal((await handle(post('speak', { text: 'hi' }, { Origin: 'https://evil.test' }), w.env, w.io)).status, 403); assert.equal((await handle(new Request(HOST + '/api/speak'), w.env, w.io)).status, 405); assert.equal((await handle(post('admin', {}), w.env, w.io)).status, 404); assert.equal(w.calls.length, 0);
});
test('a bad request does not use up the day', async () => { const w = world(); for (const b of [{}, { text: ' ' }, { text: 'a'.repeat(999) }]) assert.equal((await handle(post('speak', b), w.env, w.io)).status, 400); assert.equal(w.store.size, 0); });
test('the day and the visitor both have an end, and a broken counter closes the door', async () => {
  const w = world({ count: { 'day:speak': DAY.speak } }), r = await handle(post('speak', { text: 'hi' }), w.env, w.io);
  assert.equal(r.status, 429); assert.match((await r.json()).error.message, /7 PM Eastern/);
  const v = world({ net: async () => new Response('mp3') }); for (let i = 0; i < VISITOR.speak; i++) assert.equal((await handle(post('speak', { text: 'hi' }), v.env, v.io)).status, 200); assert.equal((await handle(post('speak', { text: 'hi' }), v.env, v.io)).status, 429);
  const x = world(); x.env.COUNT.get = () => ({ take: async () => { throw new Error('down'); } }); assert.equal((await handle(post('speak', { text: 'hi' }), x.env, x.io)).status, 503); assert.equal(x.calls.length, 0);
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
test('too many lines, long lines and huge sounds are refused', async () => { const w = world(); for (const f of [form({ lines: [], text: 'x' }), form({ lines: Array(9).fill('a'), text: 'x' }), form({ lines: ['a'.repeat(200)], text: 'x' }), form({})]) assert.equal((await handle(post('hear', f), w.env, w.io)).status, 400); assert.equal((await handle(post('hear', form({ audio: 20_000 }), { 'Content-Length': '640500' }), w.env, w.io)).status, 413); });
test('one dropped request to the model is tried again, two give an honest answer', async () => {
  let n = 0; const good = brain([1], [], 'I have a penicillin allergy.'), once = world({ ai: async (...a) => { if (n++ === 0) throw new Error('AiError'); return good(...a); } }), r = await (await handle(post('hear', form({ audio: 900 })), once.env, once.io)).json(); assert.equal(r.hits[0].verdict, 'same');
  const never = world({ ai: async () => { throw new Error('AiError'); } }), x = await handle(post('hear', form({ audio: 900 })), never.env, never.io); assert.equal(x.status, 503); assert.match((await x.json()).error.message, /once more/);
});
test('forty requests at the same moment cannot pass a limit of a visitor', async () => { const w = world({ net: async () => new Response('mp3') }), all = await Promise.all(Array.from({ length: 40 }, () => handle(post('speak', { text: 'hi' }), w.env, w.io))); assert.equal(all.filter((r) => r.status === 200).length, VISITOR.speak); assert.equal(w.calls.length, VISITOR.speak); });
test('one camera pass opens one call, also when it is sent many times at once', async () => { const w = world({ net: async () => new Response('v=0 a', { status: 201, headers: { Location: '/v1/realtime/calls/c1' } }) }), pass = await seal(w.env, 's', w.io.now() + 50000), all = await Promise.all(Array.from({ length: 6 }, () => handle(post('call', { sdp: 'v=0', pass }), w.env, w.io))); assert.equal(all.filter((r) => r.status === 200).length, 1); assert.equal(w.calls.filter(([, i]) => i.method === 'POST').length, 1); });
test('changing the address inside one IPv6 network does not make a new visitor', () => { assert.equal(network('2001:db8:1:2:aaaa::1'), network('2001:0db8:0001:0002:ffff:1:2:3')); assert.notEqual(network('2001:db8:1:2::1'), network('2001:db8:1:3::1')); assert.equal(network('2001:db8::1'), '2001:db8:0:0::/64'); assert.equal(network('::ffff:203.0.113.9'), '203.0.113.9'); assert.equal(network('203.0.113.9'), '203.0.113.9'); });
test('words after a pause are checked against the lines that were just ticked', async () => {
  const ask = async (f, response) => { const w = world({ ai: async () => ({ response }) }), r = await handle(post('hear', form(f)), w.env, w.io); return [r.status, await r.json()]; }, f = { text: "No, that's wrong.", after: ['I have a penicillin allergy.', "I don't want the operation."] };
  const [, r] = await ask(f, `{"undone":["that's wrong"]}`); assert.deepEqual(r.hits.map((h) => [h.line, h.verdict]), [[0, 'different'], [1, 'different']]); assert.equal(r.hits[0].said, "I have a penicillin allergy. No, that's wrong.");
  assert.deepEqual((await ask(f, 'hm'))[1].hits.map((h) => h.verdict), ['unknown', 'unknown']); for (const after of [['one'], 'x', [' ', 'b'], ['a'.repeat(401), 'b']]) assert.equal((await ask({ ...f, after }, '{"undone":[]}'))[0], 400);
});
test('when the free day of the models is over, nobody is told to ask once more', async () => { let n = 0; const w = world({ ai: async () => { n++; throw new Error('4006: you have used up your daily free allocation of 10,000 neurons'); } }), r = await handle(post('hear', form({ text: 'I fell.' })), w.env, w.io), b = await r.json(); assert.deepEqual([r.status, b.error.code, n], [429, 'limit_day', 1]); assert.match(b.error.message, /7 PM Eastern/); });
test('words after a pause do not use up the bits of speech', async () => { const w = world({ ai: async () => ({ response: '{"undone":[]}' }) }); await handle(post('hear', form({ text: "No, that's wrong.", after: ['One.', 'Two.'] })), w.env, w.io); await handle(post('hear', form({ text: 'I fell.' })), w.env, w.io); assert.deepEqual([w.store.get('day:after'), w.store.get('day:hear')], [2, 1]); });   // one question for each line
test('something that is not a form is refused before it is counted', async () => { const w = world(), r = await handle(post('hear', { lines: LINES }), w.env, w.io); assert.deepEqual([r.status, w.store.size], [400, 0]); });
test('names that every object has are no paths', async () => { const w = world(); for (const p of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) assert.equal((await handle(post(p, { text: 'hi' }), w.env, w.io)).status, 404, p); assert.deepEqual([w.calls.length, w.store.size], [0, 0]); });
test('only plain sound of a known length is heard', async () => {
  let n = 0; const w = world({ ai: async () => { n++; return { text: '' }; } }), bytes = async (b, change) => { const v = new DataView(await b.arrayBuffer()); change(v); return new Blob([v]); }, good = wav(new Float32Array(16000), 16000);
  const bad = [new Blob([new Uint8Array(20000)]), new Blob(['ID3 not a wav at all, but long enough to look like one, ' + 'x'.repeat(200)]), await bytes(good, (v) => v.setUint16(20, 0x55, true)), await bytes(good, (v) => v.setUint32(24, 4000, true)), new Blob([new Uint8Array(20)])];
  for (const audio of bad) assert.equal((await handle(post('hear', form({ audio })), w.env, w.io)).status, 400); assert.deepEqual([n, w.store.size], [0, 0]);
  assert.equal((await handle(post('hear', form({ audio: good })), w.env, w.io)).status, 200); assert.equal((await handle(post('hear', form({ audio: 13_600 })), w.env, w.io)).status, 200); assert.equal(n, 2);
});
test('a form that cannot be used is refused before it is counted', async () => { const w = world(); for (const f of [form({ lines: [], text: 'x' }), form({}), form({ audio: 14_300 }), form({ text: 'x', after: ['one'] })]) assert.ok((await handle(post('hear', f), w.env, w.io)).status >= 400); assert.equal((await handle(post('speak', null), w.env, w.io)).status, 400); assert.equal(w.store.size, 0); });
test('without its two secrets the server does nothing', async () => { for (const k of ['SALT', 'SIGN_SPEAK_API_KEY']) { const w = world(); delete w.env[k]; assert.equal((await handle(post('camera', {}), w.env, w.io)).status, 503); assert.equal(w.calls.length, 0); } });
test('a camera that Sign-Speak could not start is given back', async () => { const w = world({ net: async () => new Response('', { status: 500 }) }); for (let i = 0; i < VISITOR.read + 3; i++) assert.equal((await handle(post('camera', {}), w.env, w.io)).status, 502); assert.equal(w.store.get('day:read'), 0); });
test('a body without a length is read only up to the limit', async () => {
  const w = world(); let sent = 0; const body = new ReadableStream({ pull(c) { sent += 65536; if (sent > 40e6) c.close(); else c.enqueue(new Uint8Array(65536)); } }), r = await handle(new Request(`${HOST}/api/speak`, { method: 'POST', headers: { Origin: HOST }, body, duplex: 'half' }), w.env, w.io); assert.equal(r.status, 413); assert.ok(sent < 2e6, String(sent));
});
test('words beyond the limit are admitted, not dropped in silence', async () => { const w = world({ ai: async (m) => (m.includes('whisper') ? { text: 'We talked about the weather. '.repeat(20) } : { response: '{"about":[]}' }) }), r = await (await handle(post('hear', form({ audio: 900 })), w.env, w.io)).json(); assert.equal(r.unread, true); });
test('answers are not for search engines, and their type is not guessed', async () => { const w = world(), r = await handle(post('admin', {}), w.env, w.io); assert.deepEqual([r.headers.get('X-Robots-Tag'), r.headers.get('X-Content-Type-Options')], ['noindex', 'nosniff']); });
