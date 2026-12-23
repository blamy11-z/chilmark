// Logic test: reads the same signing through the live path, as a camera would send it.
// node bench/live.mjs <final model> <interim model or -> <odd|even> <part/parts>
import fs from 'node:fs'; import http from 'node:http'; import { createRequire } from 'node:module';
import { call } from './api.mjs';
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM || import.meta.url)('playwright');
const [model, interim = '-', half = 'odd', part = '1/1'] = process.argv.slice(2), [p, parts] = part.split('/').map(Number);
const [, ...rows] = fs.readFileSync(new URL('./cases.tsv', import.meta.url), 'utf8').trim().split(/\r?\n/).map((l) => l.split('\t'));
const media = new URL('../../media/raw/', import.meta.url), cases = Object.fromEntries(rows.map((r) => [r[0], r[2]]));
const ids = Object.keys(cases).filter((id) => (+id.slice(1) % 2 === 1) === (half === 'odd') && fs.existsSync(new URL(id + '.mp4', media))).filter((_, i) => i % parts === p - 1);
const secret = await call('/realtime/client_secrets', { expires_after_seconds: 120, session: { modalities: ['slr'], slr: { model, fps: 30, ...(interim !== '-' ? { interim: { model: interim } } : {}) } } });

// Serves only the test clips, to this browser.
const srv = http.createServer((q, s) => {
  const f = q.url.match(/^\/([mlws]\d\d)\.mp4$/);
  if (f) { s.setHeader('Content-Type', 'video/mp4'); return s.end(fs.readFileSync(new URL(f[1] + '.mp4', media))); }
  s.statusCode = q.url === '/' ? 200 : 404; s.end();
}).listen(0, '127.0.0.1');
await new Promise((r) => srv.on('listening', r));
const b = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] }), page = await b.newPage();
await page.goto(`http://127.0.0.1:${srv.address().port}/`);

const r = await page.evaluate(async ([ids, value, iceServers]) => {
  const v = document.createElement('video'), c = document.createElement('canvas'), x = c.getContext('2d'); v.muted = true; c.width = 720; c.height = 512;
  const paint = setInterval(() => { x.fillStyle = '#eef3ee'; x.fillRect(0, 0, 720, 512); if (v.readyState > 1) { const k = Math.max(720 / v.videoWidth, 512 / v.videoHeight); x.drawImage(v, (720 - v.videoWidth * k) / 2, (512 - v.videoHeight * k) / 2, v.videoWidth * k, v.videoHeight * k); } }, 33);
  const pause = (ms) => new Promise((r) => setTimeout(r, ms)), pc = new RTCPeerConnection({ iceServers }), ch = pc.createDataChannel('sign-speak-events'), seen = []; let wake = () => {};
  ch.onmessage = (e) => { seen.push(JSON.parse(e.data)); wake(); };
  const until = async (ok, ms) => { for (const end = Date.now() + ms; ;) { const i = seen.findIndex((m) => !m.used && ok(m)); if (i >= 0) { seen[i].used = 1; return seen[i]; } if (Date.now() > end) throw new Error('timeout'); await Promise.race([new Promise((r) => { wake = r; }), pause(500)]); } };
  pc.addTransceiver('audio'); pc.addTrack(c.captureStream(30).getVideoTracks()[0]);
  await pc.setLocalDescription(await pc.createOffer()); for (let i = 0; i < 20 && pc.iceGatheringState !== 'complete'; i++) await pause(200);
  const res = await fetch('https://api.sign-speak.com/v1/realtime/calls', { method: 'POST', headers: { Authorization: 'Bearer ' + value, 'Content-Type': 'application/sdp' }, body: pc.localDescription.sdp });
  if (res.status !== 201) return { error: res.status + ' ' + await res.text() };
  const url = new URL(res.headers.get('Location'), 'https://api.sign-speak.com'), t0 = Date.now(), out = {};
  await pc.setRemoteDescription({ type: 'answer', sdp: await res.text() }); await until((m) => m.type === 'session.admitted', 50000); const admitted = Date.now() - t0;
  const send = (type) => ch.send(JSON.stringify({ type, event_id: crypto.randomUUID() }));
  for (const id of ids) try {
    v.src = `/${id}.mp4`; await new Promise((r) => { v.oncanplaythrough = r; });
    send('slr.start'); await until((m) => m.type === 'slr.started', 10000); await pause(300); v.play(); await new Promise((r) => { v.onended = r; }); await pause(400);
    const t = Date.now(); send('slr.stop'); const d = await until((m) => m.type === 'slr.transcript.done', 20000);
    out[id] = { read: d.text, confidence: d.confidence, ms: Date.now() - t };
  } catch (e) { out[id] = { read: '', error: String(e) }; }
  clearInterval(paint); await fetch(url, { method: 'DELETE', headers: { Authorization: 'Bearer ' + value } }).catch(() => {}); pc.close();
  return { admitted, out, errors: seen.filter((m) => m.type === 'error') };
}, [ids, secret.client_secret.value, secret.ice_servers]).catch((e) => ({ error: String(e) }));
await b.close(); srv.close();
if (r.error) { console.log('error', String(r.error).slice(0, 400)); process.exit(1); }
fs.writeFileSync(new URL(`../results/readings/live-${model}-${half}-${p}of${parts}.json`, import.meta.url), JSON.stringify(Object.fromEntries(Object.entries(r.out).map(([k, d]) => [k, { said: cases[k], ...d }])), null, 1));
console.log(model, part, 'admitted in', r.admitted, 'ms', r.errors.length ? JSON.stringify(r.errors).slice(0, 300) : '');
for (const [k, d] of Object.entries(r.out)) console.log(' ', k, d.ms, d.confidence, '|', cases[k], '|', d.read, d.error || '');
