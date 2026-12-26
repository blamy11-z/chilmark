// Two live things: reading a signed line from the camera, and hearing a room through the microphone.
import { Sentences, wav } from '/voice.js';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export class Problem extends Error { constructor(message, code) { super(message); this.code = code; } }
/** Before the first sign the model sometimes guesses a caption company's credit, and its first word alone is often a stray piece. Neither is shown. The finished line is never touched. */
const CREDIT = /caption(s|ed|ing)\b.*\.(com|org)/i;
const NOBODY = 'No signing was seen. Move back until your face and both hands are in the picture.';
export async function api(path, body) {
  const r = await fetch('/api/' + path, { method: 'POST', ...(body instanceof FormData ? { body } : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) }).catch(() => { throw new Problem('No connection. Your lines are still here.', 'offline'); });
  if (r.ok) return /json/.test(r.headers.get('Content-Type')) ? r.json() : r.blob();
  const e = (await r.json().catch(() => ({}))).error; throw new Problem(e?.message || 'Something broke on our side. Try again in a moment.', e?.code || 'server');
}
const denied = (e, what) => new Problem(e?.name === 'NotAllowedError' ? `The browser blocked the ${what}. Allow it in the address bar, then press again.` : e?.name === 'NotFoundError' ? `No ${what} was found on this device.` : `The ${what} did not start. Close other apps that use it and press again.`, 'device');

export async function openCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Problem('This browser has no camera access. You can type your line.', 'device');
  const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, facingMode: 'user' } }).catch((e) => { throw denied(e, 'camera'); });
  video.srcObject = s; await video.play().catch(() => {}); return s;
}
/** Opens a call, says when to sign, and gives back the English. finish() ends the line, cancel() drops it. */
export function readLine(stream, { onSign, onText }) {
  let end, drop; const ended = new Promise((r) => { end = r; }), dropped = new Promise((_, no) => { drop = () => no(new Problem('Stopped.', 'cancel')); });
  const work = (async () => {
    const pass = await api('camera', {}), pc = new RTCPeerConnection({ iceServers: pass.ice }), ch = pc.createDataChannel('sign-speak-events'), seen = []; let wake = () => {}, final = '';
    ch.onmessage = (e) => { const m = JSON.parse(e.data); seen.push(m); if (m.type === 'slr.transcript.delta' && /\S\s+\S/.test(m.text || '') && !CREDIT.test(m.text)) onText(m.text); wake(); }; pc.onconnectionstatechange = () => wake();
    const until = async (ok, ms, sorry) => { for (const stop = Date.now() + ms; ;) { const i = seen.findIndex((m) => !m.used && ok(m)); if (i >= 0) { seen[i].used = 1; return seen[i]; } if (Date.now() > stop || pc.connectionState === 'failed' || seen.some((m) => m.type === 'error' && m.error?.fatal)) throw new Problem(sorry, 'slow'); await Promise.race([new Promise((r) => { wake = r; }), wait(400)]); } };
    const send = (type) => ch.send(JSON.stringify({ type, event_id: crypto.randomUUID() }));
    try {
      pc.addTransceiver('audio'); pc.addTrack(stream.getVideoTracks()[0], stream); await pc.setLocalDescription(await pc.createOffer()); for (let i = 0; i < 14 && pc.iceGatheringState !== 'complete'; i++) await wait(150);
      const a = await api('call', { sdp: pc.localDescription.sdp, pass: pass.pass }), born = Date.now(); await pc.setRemoteDescription({ type: 'answer', sdp: a.sdp });
      await until((m) => m.type === 'session.admitted', 12000, 'The reader is busy. Try again in a minute, or type the line.'); send('slr.start'); await until((m) => m.type === 'slr.started', 6000, 'The reader did not start. Press again.');
      const left = Math.max(5, Math.min(15, a.seconds - (Date.now() - born) / 1000 - 6)); onSign(left); await Promise.race([ended, wait(left * 1000)]); await wait(250); send('slr.stop');
      final = (await until((m) => m.type === 'slr.transcript.done', 9000, seen.some((m) => m.type === 'slr.transcript.delta' && m.text) ? 'It could not read that in time. Sign it again, or type it.' : NOBODY)).text?.trim() || '';
    } finally { if (ch.readyState === 'open') ch.close(); pc.close(); }
    if (!final) throw new Problem(NOBODY, 'empty'); return final;
  })();
  return { text: Promise.race([work, dropped]), finish: () => end(), cancel: () => { end(); drop(); } };
}
/** onTrouble('lost') when the microphone is taken away, 'silent' after ten seconds without any sound at all, 'back' when it returns. */
export async function openEar(onSentence, onLevel, onTrouble = () => {}) {
  if (!navigator.mediaDevices?.getUserMedia) throw new Problem('This browser has no microphone access.', 'device');
  const stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).catch((e) => { throw denied(e, 'microphone'); });
  const c = new AudioContext(); await c.resume(); await c.audioWorklet.addModule('/ear-worklet.js'); const n = new AudioWorkletNode(c, 'ear', { numberOfOutputs: 0 }), cut = new Sentences(c.sampleRate, (x) => onSentence(wav(x, c.sampleRate)), onLevel); let deaf = false, closed = false, alive = Date.now(), mute = false;
  n.port.onmessage = (e) => { if (e.data.some((v) => v > 1e-5 || v < -1e-5)) { alive = Date.now(); if (mute) { mute = false; onTrouble('back'); } } if (!deaf) cut.push(e.data); }; c.createMediaStreamSource(stream).connect(n);
  stream.getAudioTracks()[0].onended = () => { if (!closed) onTrouble('lost'); }; c.onstatechange = () => { if (!closed && c.state !== 'running') c.resume().catch(() => {}); };
  const watch = setInterval(() => { if (!mute && Date.now() - alive > 10000) { mute = true; onTrouble('silent'); } }, 1000);
  return { hush(on) { deaf = on; if (on) cut.cur = null; }, /** The sentence in the middle of being said is still checked, unless everything is being erased. */ close(drop) { closed = true; clearInterval(watch); if (!drop && !deaf && cut.cur) cut.flush(); deaf = true; stream.getTracks().forEach((t) => t.stop()); c.close(); } };
}
