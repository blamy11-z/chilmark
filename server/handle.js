// The whole server. env: AI (Workers AI), COUNT (daily counters, counter/worker.js), SIGN_SPEAK_API_KEY, SALT. Nothing a visitor says is stored or logged.
import { words } from '../core/compare.js';
import { after, listen } from '../core/listen.js';
import { narrow } from '../core/narrow.js';
import { MAX, once, take, visitor } from './limits.js';

const LLM = '@cf/meta/llama-3.3-70b-instruct-fp8-fast', EAR = '@cf/openai/whisper-large-v3-turbo', SIGN = 'https://api.sign-speak.com/v1';
export const READ_SECONDS = 27; // a call is hung up by the server after this, whatever the browser does
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
class Stop extends Error { constructor(status, code, message) { super(message); this.status = status; this.code = code; } }
const FULL = { day: ['Today’s live checks are used up. Dana’s visit still plays, and live checks are back tomorrow.', 429], visitor: ['You have used today’s live checks. Dana’s visit still plays, and yours are back tomorrow.', 429], counter: ['Live checks are resting for a moment. Try again in a minute.', 503] };

const text = (v, max, what) => { if (typeof v !== 'string' || !v.trim()) throw new Stop(400, 'empty', `Missing ${what}.`); const s = v.replace(/\s+/g, ' ').trim(); if (s.length > max) throw new Stop(400, 'too_long', `That ${what} is too long. Keep it under ${max} characters.`); return s; };
const lineList = (v) => { if (!Array.isArray(v) || !v.length || v.length > MAX.lines) throw new Stop(400, 'lines', `Send 1 to ${MAX.lines} lines.`); return v.map((l) => text(l, MAX.line, 'line')); };
const time = (p, ms, message) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Stop(504, 'slow', message)), ms); })]).finally(() => clearTimeout(t)); };

/** Workers AI now and then drops a request. One more try, then an honest answer. When the free day of the models is over (4006), trying again helps nobody. */
async function ai(env, model, input, message) {
  const go = () => time(env.AI.run(model, input), 12000, message);
  const over = (e) => { if (e instanceof Stop) throw e; if (/\b4006\b|daily free allocation/.test(e?.message)) throw new Stop(429, 'limit_day', FULL.day[0]); };
  return go().catch((e) => { over(e); return go(); }).catch((e) => { over(e); console.error('chilmark ai', e?.name); throw new Stop(503, 'ai', message); });
}
async function llm(env, messages) {
  const r = await ai(env, LLM, { messages, temperature: 0, max_tokens: 500 }, 'That sentence was not checked. Ask for the line once more.');
  return typeof r.response === 'object' ? JSON.stringify(r.response) : r.response ?? r.choices?.[0]?.message?.content ?? '';
}
/** Which confirmed lines the words are about, and whether each one was said right. doubt: lines that were named, but the answer about them could not be used. See core/listen.js. */
export async function check(env, lines, heard) {
  const r = await listen(lines, heard, (messages) => llm(env, messages)), hits = r.hits.filter((h) => h.verdict !== 'unknown'), doubt = r.hits.filter((h) => h.verdict === 'unknown').map((h) => h.line);
  return { heard: words(heard).length ? heard : '', unread: r.unread || doubt.length > 0, doubt, other: r.other, loose: r.loose, hits: hits.map((h) => ({ ...h, differences: h.differences.map((d) => ({ ...d, voiced: narrow(d.signed, d.voiced) })) })) };
}
/** Words after a pause, against lines that were just ticked: { lines, after: what was said for each of them, text, asked }. "unknown" goes back too, so the page can take the tick away. */
async function later(f, env, lines) {
  let said; try { said = JSON.parse(f.get('after')); } catch { /* said stays empty */ } if (!Array.isArray(said) || said.length !== lines.length) throw new Stop(400, 'after', 'Send what was said for each line.');
  const before = said.map((t) => text(t, MAX.heard, 'sentence')), more = text(f.get('text'), MAX.heard, 'sentence'), asked = f.get('asked') ? text(f.get('asked'), MAX.heard, 'question') : '';
  return { heard: more, unread: false, doubt: [], other: false, loose: '', hits: await Promise.all(before.map(async (t, line) => ({ line, ...(await after(t, more, asked, (messages) => llm(env, messages))) }))) };
}
// Whisper fills silence with polite phrases. A lone one of these is not something an interpreter said.
const GHOST = /^(thank you( very much| for watching)?|thanks( for watching)?|you|bye( bye)?|okay|please subscribe|\.+)[.!]?$/i;
const b64 = (buf) => { let s = ''; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
async function hearRoom(f, env) {
  const audio = f.get('audio');
  const lines = lineList((() => { try { return JSON.parse(f.get('lines')); } catch { return null; } })());
  if (f.has('after')) return later(f, env, lines);
  if (typeof f.get('text') === 'string') return check(env, lines, text(f.get('text'), MAX.heard, 'sentence'));
  if (!audio || typeof audio === 'string' || !audio.size) throw new Stop(400, 'audio', 'No sound came through.');
  if (audio.size > MAX.audio) throw new Stop(413, 'audio_long', 'That piece of sound is too long.');
  const r = await ai(env, EAR, { audio: b64(await audio.arrayBuffer()), language: 'en' }, 'That sentence was not heard. Ask for the line once more.');
  const heard = (r.text || '').replace(/\s+/g, ' ').trim().slice(0, MAX.heard);
  return GHOST.test(heard) ? { heard: '', unread: false, doubt: [], other: false, loose: '', hits: [] } : check(env, lines, heard);
}

async function signSpeak(env, path, init = {}, fetcher = fetch) {
  const r = await fetcher(SIGN + path, { ...init, headers: { Authorization: `Bearer ${env.SIGN_SPEAK_API_KEY}`, ...(init.body && !init.headers?.['Content-Type'] ? { 'Content-Type': 'application/json' } : {}), ...init.headers }, signal: AbortSignal.timeout(20000) }).catch(() => { throw new Stop(502, 'sign_speak', 'Sign-Speak did not answer. Try again in a moment.'); });
  if (!r.ok) throw new Stop(r.status === 402 || r.status === 429 ? 429 : 502, r.status === 402 ? 'credit' : 'sign_speak', r.status === 402 ? 'The credit for live signing is used up. You can still type your lines.' : 'Sign-Speak did not answer. Try again in a moment.');
  return r;
}
// The browser never sees a Sign-Speak secret: it gets one sealed for a minute and gives it back with its offer.
const sealKey = async (env) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', new TextEncoder().encode('seal|' + env.SALT)), 'AES-GCM', false, ['encrypt', 'decrypt']);
export async function seal(env, value, until, id = crypto.randomUUID()) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await sealKey(env), new TextEncoder().encode(JSON.stringify({ value, until, id }))); return b64(new Uint8Array([...iv, ...new Uint8Array(c)])); }
export async function open(env, sealed, now) {
  try { const b = Uint8Array.from(atob(sealed), (c) => c.charCodeAt(0)), o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await sealKey(env), b.slice(12)))); if (o.until < now || !o.id) throw 0; return o; } catch { throw new Stop(400, 'expired', 'That took too long to start. Press record again.'); }
}
async function camera(env, io) {
  const r = await (await signSpeak(env, '/realtime/client_secrets', { method: 'POST', body: JSON.stringify({ expires_after_seconds: 60, session: { modalities: ['slr'], slr: { model: 'iris.5.gaze', fps: 30, interim: { model: 'iris.5.glimpse', rate_hz: 3 } } } }) }, io.fetch)).json();
  return { pass: await seal(env, r.client_secret.value, io.now() + 55000), ice: r.ice_servers || [] };
}
async function call(env, body, io) {
  const sdp = body?.sdp; if (typeof sdp !== 'string' || !sdp.startsWith('v=0') || sdp.length > MAX.sdp) throw new Stop(400, 'offer', 'The camera did not start. Press record again.');
  const { value: secret, id: pass, until } = await open(env, String(body.pass || ''), io.now());
  if (!(await once(env, pass, until).catch(() => false))) throw new Stop(400, 'used', 'That did not start. Press record again.');
  const r = await signSpeak(env, '/realtime/calls', { method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/sdp' }, body: sdp }, io.fetch), at = r.headers.get('Location') || '', id = at.match(/^(?:https:\/\/api\.sign-speak\.com)?\/v1(\/realtime\/calls\/[\w-]+)$/)?.[1];
  if (!id) throw new Stop(502, 'sign_speak', 'Sign-Speak did not answer. Try again in a moment.');
  io.later(io.sleep(READ_SECONDS * 1000).then(() => signSpeak(env, id, { method: 'DELETE' }, io.fetch)).catch(() => {}));
  return { sdp: await r.text(), seconds: READ_SECONDS };
}
async function avatar(env, line, io) {
  let j = await (await signSpeak(env, '/sign/generations', { method: 'POST', body: JSON.stringify({ model: 'slg.3.md', input: { text: line }, avatar: 'v2-subject-2', background: 'solid', background_color: '#F2B632' }) }, io.fetch)).json();
  for (let n = 0; n < 22 && !['completed', 'failed', 'canceled'].includes(j.status); n++) { await io.sleep(1000); j = await (await signSpeak(env, `/sign/generations/${encodeURIComponent(j.id)}`, {}, io.fetch)).json(); }
  if (j.status !== 'completed' || !/^https:\/\//.test(j.output?.url || '')) throw new Stop(504, 'slow', 'The avatar took too long. Try again.');
  return { url: j.output.url };
}

export async function handle(req, env, io) {
  const url = new URL(req.url), path = url.pathname.replace(/^\/api\//, '');
  try {
    if (req.method !== 'POST') throw new Stop(405, 'method', 'Use POST.');
    if (req.headers.get('Origin') !== url.origin) throw new Stop(403, 'origin', 'This works from the Chilmark page only.');
    if (Number(req.headers.get('Content-Length') || 0) > MAX.audio + 20000) throw new Stop(413, 'too_big', 'That is too much at once.');
    let kind = { camera: 'read', call: null, hear: 'hear', speak: 'speak', sign: 'sign' }[path];
    if (kind === undefined) throw new Stop(404, 'path', 'There is nothing here.');
    const sent = path === 'hear' ? await req.formData().catch(() => { throw new Stop(400, 'form', 'Send the sound and the lines as a form.'); }) : null, body = sent ? null : await req.json().catch(() => { throw new Stop(400, 'json', 'That could not be read.'); });
    // cheap checks first, so a bad request does not use up anybody's day
    const line = path === 'speak' ? text(body.text, MAX.speak, 'line') : path === 'sign' ? text(body.text, MAX.line, 'line') : ''; if (sent?.has('after')) kind = 'after';
    if (kind) { const t = await take(env, kind, await visitor(req.headers.get('CF-Connecting-IP') || 'local', env.SALT, io.now()), io.now()); if (!t.ok) throw new Stop(FULL[t.limit][1], 'limit_' + t.limit, FULL[t.limit][0]); }
    if (path === 'hear') return json(await hearRoom(sent, env));
    if (path === 'camera') return json(await camera(env, io));
    if (path === 'call') return json(await call(env, body, io));
    if (path === 'sign') return json(await avatar(env, line, io));
    const r = await signSpeak(env, '/audio/speech', { method: 'POST', body: JSON.stringify({ input: line, voice: body.voice === 'male' ? 'default-male' : 'default-female' }) }, io.fetch);
    return new Response(r.body, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
  } catch (e) {
    if (e instanceof Stop) return json({ error: { code: e.code, message: e.message } }, e.status);
    console.error('chilmark', path, e?.name); return json({ error: { code: 'server', message: 'Something broke on our side. Try again in a moment.' } }, 500);
  }
}
