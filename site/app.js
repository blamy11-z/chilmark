import { api, openCamera, readLine, openEar } from '/live.js'; import { wav } from '/voice.js';
const $ = (i) => document.getElementById(i), el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const DANA = ['I am allergic to penicillin.', 'I stopped taking the blue pills last week.', 'I do not want the surgery.', 'I need to eat something first because I have diabetes.'], MAX = 8, LONG = 160, KEY = 'chilmark.lines', NOW = 'chilmark.visit';
const load = () => { try { const a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x.trim()).slice(0, MAX) : []; } catch { return []; } };
let lines = load(), editing = -1;
/** One visit: its own copy of the lines, so changing the list later does not rewrite what was said. */
let visit = null, ear = null, lock = null, queue = Promise.resolve();
const blank = () => ({ status: 'waiting', heard: '', at: '', differences: [], byHand: false }), begin = (list, sample) => (visit = { list: [...list], marks: list.map(blank), heard: [], sample, on: true, missed: 0, pending: 0, trouble: '' });
/** A real visit survives a reload of this tab, and goes when the tab is closed. */
const remember = () => { if (!visit || visit.sample) return; try { const { list, marks, heard, missed } = visit; sessionStorage.setItem(NOW, JSON.stringify({ list, marks, heard: heard.slice(-40), missed })); } catch { /* it lives until the page closes */ } };
try { const v = JSON.parse(sessionStorage.getItem(NOW)); if (Array.isArray(v?.list) && v.list.length && v.marks?.length === v.list.length && Array.isArray(v.heard)) visit = { ...v, missed: v.missed || 0, pending: 0, sample: false, on: false, trouble: '' }; } catch { /* nothing to bring back */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* a private window: the lines live until it closes */ } };
const oops = (id, e) => { const o = $(id); o.hidden = !e; o.textContent = e?.message || ''; }, clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/* ---- three views ---- */
const VIEWS = ['lines', 'room', 'after'], TITLES = { lines: 'My lines', room: 'In the room', after: 'After' };
function go(v, push = true) {
  if (!VIEWS.includes(v)) v = 'lines'; if (v !== 'lines') closeCamera();
  for (const x of VIEWS) $(x).hidden = x !== v; document.querySelectorAll('nav button').forEach((b) => b.dataset.go === v ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')); document.title = `${TITLES[v]} · Chilmark`;
  if (push && location.hash !== '#' + v) history.pushState(null, '', '#' + v); scrollTo(0, 0); $(v).querySelector('h1').focus({ preventScroll: true }); draw();
}
document.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); }); addEventListener('popstate', () => go(location.hash.slice(1), false));
/** Lists are drawn anew, so the button that had the keyboard is found again by its name, or the nearest one of its kind. */
function refocus(k) { const [kind, i] = k.split(':'), all = [...document.querySelectorAll(`[data-k^="${kind}:"]`)].filter((e) => e.offsetParent); (all.find((e) => e.dataset.k === k) || all.find((e) => +e.dataset.k.split(':')[1] > +i) || all.at(-1) || document.querySelector('main:not([hidden]) h1')).focus({ preventScroll: true }); }
const tell = (t) => { $('tell').textContent = t; };
function draw() { const k = document.activeElement?.dataset?.k; redraw(); if (k && !document.activeElement?.dataset?.k) refocus(k); }
function redraw() { const n = document.querySelector('nav [data-go=room]'); n.classList.toggle('live', Boolean(ear)); if (ear) n.setAttribute('aria-label', 'In the room, listening now'); else n.removeAttribute('aria-label'); drawLines(); drawRoom(); drawAfter(); }

/* ---- my lines ---- */
function drawLines() {
  $('mine').replaceChildren(...lines.map((t, i) => { const li = el('li'), d = el('div'), b = (name, f) => { const x = el('button', name); x.dataset.k = `${name.split(' ')[0]}:${i}`; x.setAttribute('aria-label', `${name}: ${t}`); x.onclick = f; return x; };
    d.append(b('See it signed', () => signBack(t)), b('Change', () => { editing = i; ask(t); }), b('Remove', () => { lines.splice(i, 1); editing = -1; asking(false); keep(); draw(); })); li.append(el('b', t), d); return li; }));
  $('none').hidden = lines.length > 0; $('foot').hidden = !lines.length; $('count').textContent = lines.length === 1 ? 'One line so far.' : `${lines.length} lines.`; const full = lines.length >= MAX && editing < 0; if (!reading) $('rec').disabled = full; if (full) $('recNote').textContent = `${MAX} lines is the most. Remove one to add another.`;
}
$('dana').onclick = () => { lines = [...DANA]; keep(); draw(); };
const mode = (sign) => { $('bySign').setAttribute('aria-pressed', sign); $('byType').setAttribute('aria-pressed', !sign); $('cam').hidden = $('signAct').hidden = !sign; $('typeAct').hidden = sign; asking(false); oops('oops'); if (!sign) { closeCamera(); $('typed').focus(); } };
$('bySign').onclick = () => mode(true); $('byType').onclick = () => mode(false);
$('typeAct').onsubmit = (e) => { e.preventDefault(); const t = $('typed').value.replace(/\s+/g, ' ').trim(); if (!t) return oops('oops', new Error('Type your line first.')); if (lines.length >= MAX && editing < 0) return oops('oops', new Error(`${MAX} lines is the most. Remove one to add another.`)); oops('oops'); ask(t); };

/** While a line is being checked, the question takes the place of the buttons, so it is seen without scrolling. */
function asking(on) { $('ask').hidden = !on; $('booth').classList.toggle('asking', on); }
/** Every line passes here: the person looks at every word and says yes. */
let draft = [];
function ask(t) { t = t.replace(/\s+/g, ' ').trim(); draft = (t[0].toUpperCase() + t.slice(1)).split(' ').map((w) => ({ w })); asking(true); $('askTitle').textContent = editing < 0 ? 'Is every word right?' : 'Change any word'; $('askNote').textContent = 'Press a word to change it. Empty it to take it out.'; drawWords(); $('ask').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); $('yes').focus({ preventScroll: true }); }
function drawWords() {
  $('words').replaceChildren(...draft.flatMap((d, i) => { const b = el('button', d.w, d.new ? 'new' : ''); b.setAttribute('aria-label', `Change “${d.w}”`); b.onclick = () => { const f = el('input'); f.value = d.w; f.maxLength = 60; f.size = Math.max(3, d.w.length); f.setAttribute('aria-label', 'New word'); let done = false;
    const save = () => { if (done) return; done = true; const v = f.value.replace(/\s+/g, ' ').trim(); if (!v) draft.splice(i, 1); else if (v !== d.w) draft.splice(i, 1, ...v.split(' ').map((w) => ({ w, new: true }))); drawWords(); }; f.onblur = save; f.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); $('yes').focus(); } if (e.key === 'Escape') { f.value = d.w; save(); } }; f.oninput = () => { f.size = Math.max(3, f.value.length); }; b.replaceWith(f); f.focus(); f.select(); }; return [b, ' ']; }));
  $('yes').disabled = !draft.length;
}
$('yes').onclick = () => {
  let t = draft.map((d) => d.w).join(' ').trim(); if (!t) return; t = t[0].toUpperCase() + t.slice(1); if (!/[.?!]$/.test(t)) t += '.'; if (t.length > LONG) return oops('oops', new Error(`That is ${t.length - LONG} characters too long. Make it shorter, or split it into two lines.`));
  if (lines.some((x, i) => i !== editing && x.toLowerCase() === t.toLowerCase())) return oops('oops', new Error('That line is already on your list.'));
  if (editing >= 0) lines[editing] = t; else lines.push(t); editing = -1; oops('oops'); keep(); asking(false); $('typed').value = ''; draw(); const full = lines.length >= MAX; if (!full) $('recNote').textContent = 'Saved. Sign the next one, or take them to the room.'; tell('Line saved.'); (full ? document.querySelector('#foot button') : $('typeAct').hidden ? $('rec') : $('typed')).focus();
};
$('no').onclick = () => { editing = -1; asking(false); ($('typeAct').hidden ? $('rec') : $('typed')).focus(); };

let stream = null, reading = null, tick;
function closeCamera() { reading?.cancel(); reading = null; clearInterval(tick); stream?.getTracks().forEach((t) => t.stop()); stream = null; $('me').srcObject = null; $('ph').hidden = false; $('live').hidden = $('clock').hidden = true; $('rec').textContent = 'Open the camera'; $('rec').disabled = lines.length >= MAX; }
$('rec').onclick = async () => {
  oops('oops'); const b = $('rec');
  if (reading?.signing) { reading.finish(); b.disabled = true; b.textContent = 'Reading your line'; clearInterval(tick); $('clock').hidden = true; return; }
  if (reading) return;
  if (!stream) { b.disabled = true; try { stream = await openCamera($('me')); $('ph').hidden = true; b.textContent = 'Sign a line'; $('recNote').textContent = 'Both hands in the picture. Press, wait for the red clock, then sign.'; } catch (e) { oops('oops', e); } b.disabled = false; b.focus(); return; }
  asking(false); b.disabled = true; b.textContent = 'Getting ready'; $('recNote').textContent = 'Wait for the red clock.';
  const me = reading = readLine(stream, { onText: (t) => { if (reading === me) { $('live').hidden = false; $('liveText').textContent = t; } },
    onSign: (sec) => { me.signing = true; b.disabled = false; b.textContent = 'I’m done'; b.focus(); $('recNote').textContent = 'Sign now. Press when you are done.'; let left = Math.floor(sec); const c = $('clock'); c.hidden = false; c.textContent = `0:${String(left).padStart(2, '0')}`; tick = setInterval(() => { left = Math.max(0, left - 1); c.textContent = `0:${String(left).padStart(2, '0')}`; if (!left) { clearInterval(tick); c.hidden = true; b.disabled = true; b.textContent = 'Reading your line'; } }, 1000); } });
  try { const t = await me.text; if (reading === me) ask(t); } catch (e) { if (e.code !== 'cancel') oops('oops', e); }
  if (reading === me) { reading = null; clearInterval(tick); $('clock').hidden = $('live').hidden = true; if (stream) { b.disabled = false; b.textContent = 'Sign a line'; $('recNote').textContent = 'Both hands in the picture. Press, wait for the red clock, then sign.'; } }
};
const clips = { 'I am allergic to penicillin.': 'm01', 'I stopped taking the blue pills last week.': 'd03', 'I do not want the surgery.': 'd11', 'I need to eat something first because I have diabetes.': 'm13' }, made = new Map();
let asked = 0;
async function signBack(t) {
  const me = ++asked, v = $('backVideo'); $('backText').textContent = t; v.removeAttribute('src'); v.load(); $('back').showModal();
  try { let u = clips[t] ? `/img/${clips[t]}.webm` : made.get(t); if (!u) { $('backNote').textContent = 'The avatar is getting ready. About ten seconds.'; u = (await api('sign', { text: t })).url; made.set(t, u); setTimeout(() => made.delete(t), 600000); } if (me !== asked) return; v.poster = clips[t] ? `/img/${clips[t]}.webp` : ''; v.src = u; await v.play().catch(() => {}); $('backNote').textContent = 'A machine signs this and can get it wrong. What the phone checks is the English line.'; } catch (e) { if (me === asked) $('backNote').textContent = e.message; }
}
$('backClose').onclick = () => $('back').close(); $('back').onclose = () => { asked++; $('backVideo').pause(); };

/* ---- in the room ---- */
const NAME = { waiting: ['', 'Not said yet'], said: ['said', 'Said right'], different: ['no', 'Doesn’t match'] };
const marked = (text, words) => { const p = document.createDocumentFragment(); let rest = text; for (const w of words.filter(Boolean)) { const i = rest.toLowerCase().indexOf(w.toLowerCase()); if (i < 0) continue; p.append(rest.slice(0, i), el('mark', rest.slice(i, i + w.length))); rest = rest.slice(i + w.length); } p.append(rest); return p; };
function drawRoom() {
  const on = Boolean(visit?.on), sample = on && visit.sample, list = on ? visit.list : lines, marks = on ? visit.marks : lines.map(blank), heard = on ? visit.heard : [], all = marks.length && marks.every((m) => m.status === 'said');
  const lost = on && visit.trouble === 'lost', silent = on && visit.trouble === 'silent', bad = marks.filter((m) => m.status === 'different').length;
  $('start').hidden = on; $('stopBox').hidden = !on; $('level').hidden = sample || lost; $('again').hidden = !lost; $('stopBtn').textContent = sample ? 'End the practice' : 'Stop listening'; $('stopBtn').className = lost ? 'btn ghost' : 'btn sun'; $('listen').disabled = !lines.length;
  $('roomTitle').textContent = lost ? 'The microphone stopped.' : silent ? 'No sound is coming in.' : on ? (bad ? (bad === 1 ? 'One of them doesn’t match.' : `${bad} of them don’t match.`) : all ? 'All of them were said right.' : sample ? 'A practice visit, with Dana’s lines.' : 'Listening.') : list.length ? 'Put the phone on the table.' : 'First, save a line.';
  $('roomLead').textContent = lost ? 'Another app may have taken it. What was said until now is still here.' : silent ? 'Check that the microphone isn’t muted or covered.' : 'It listens to your interpreter and checks your lines. No recording is kept.';
  $('status').replaceChildren(...list.map((t, i) => { const m = marks[i], late = on && m.status === 'waiting' && heard.length > 0, [c, n] = NAME[m.status], d = el('div', undefined, `ln ${late ? 'late' : c}`), h = el('div'), p = el('p'); h.append(el('b', t)); if (on) h.append(el('em', n)); d.append(h);
    if (m.byHand) p.textContent = `You marked it right at ${m.at}.`; else if (m.heard) p.append(`${m.at}: `, marked(m.heard, m.differences.map((x) => x.voiced || ''))); if (p.childNodes.length) d.append(p);
    if (on && m.status !== 'said') { const a = el('div', undefined, 'do'), s = el('button', m.status === 'different' ? 'Say it out loud' : 'Ask for this line'); s.dataset.k = `say:${i}`; s.setAttribute('aria-label', `${s.textContent}: ${t}`); s.onclick = () => cry(m.status === 'different' ? stopText(t) : `One more thing. ${t}`, i); const r = el('button', 'It was said right'); r.dataset.k = `ok:${i}`; r.setAttribute('aria-label', `It was said right: ${t}`); r.onclick = () => { marks[i] = { ...blank(), status: 'said', byHand: true, at: clock() }; remember(); draw(); }; a.append(s, r); d.append(a); } return d; }));
  if (!list.length) { const b = el('button', 'Save my first line', 'btn sun'); b.onclick = () => go('lines'); $('status').append(b); }
  $('heard').replaceChildren(...heard.slice(-6).reverse().map((h) => { const li = el('li'); li.append(el('small', h.note ? `${h.at} · ${h.note}` : h.at), h.text); return li; })); if (!heard.length) $('heard').append(el('li', on ? 'Waiting for a voice.' : 'Nothing yet.'));
}
const stopText = (line) => `Please stop. That is not what I signed. ${line}`;
function take(r, v) {
  if (v !== visit || !r.heard) return; const at = clock(); v.heard.push({ at, text: r.heard, note: r.other ? 'said to you, not for you' : r.unread ? (r.hits.length ? 'part of this could not be checked' : 'could not be checked, ask for it again') : r.hits.length ? '' : 'about something else' }); if (r.unread) v.missed++;
  for (const h of r.hits) { const ok = h.verdict === 'same'; v.marks[h.line] = { ...blank(), status: ok ? 'said' : 'different', heard: h.said || r.heard, at, differences: h.differences }; if (!ok) navigator.vibrate?.([220, 90, 220]); }
  if (r.hits.length) tell(r.hits.map((h) => `${NAME[h.verdict === 'same' ? 'said' : 'different'][1]}: ${v.list[h.line]}${h.verdict === 'same' ? '' : ` They said: ${h.said || r.heard}`}`).join(' ')); remember(); draw();
}
const SMALL = $('earNote').textContent;
const send = (blob, list) => { const f = new FormData(); f.set('lines', JSON.stringify(list)); f.set('audio', blob, 'room.wav'); return api('hear', f); };
/** Changes with every start and stop. A microphone that opens late, after a stop, finds another number and is closed again. */
let turn = 0;
const awake = async () => { lock = await navigator.wakeLock?.request('screen').catch(() => null); }, stopEar = (drop) => { turn++; ear?.close(drop); ear = null; lock?.release?.().catch(() => {}); lock = null; };
/** Pieces are sent at once and taken in the order they were said. What is still on its way when the visit ends is waited for. */
const piece = (v) => (sound) => { if (v !== visit || !v.on) return; const job = send(sound, v.list); v.pending++; job.catch(() => {}); queue = queue.then(async () => { try { const r = await job; v.pending--; if (v === visit) oops('roomOops'); take(r, v); } catch (e) { v.pending--; v.missed++; if (v === visit) oops('roomOops', e); } if (v === visit) { remember(); draw(); } }); };
const level = (x, on) => { const l = $('level'); l.classList.toggle('on', on); [...l.children].forEach((b, i) => { b.style.transform = `scaleY(${Math.max(.16, Math.min(1, x * [.6, .9, 1.1, .85, .55][i] * 1.2))})`; }); };
const hearInto = async (get) => {
  stopEar(true); const mine = turn, early = []; let v = null;
  const got = await openEar((x) => (v ? piece(v)(x) : early.push(x)), level, (kind) => { if (!v || v !== visit || mine !== turn) return; v.trouble = kind === 'back' ? '' : kind; if (kind === 'lost') stopEar(); draw(); });
  if (mine !== turn) return got.close(true); ear = got; v = get(); v.trouble = ''; early.forEach(piece(v)); await awake(); if (mine !== turn) { lock?.release?.().catch(() => {}); lock = null; }
};
$('listen').onclick = async () => {
  oops('roomOops'); if (!$('agree').checked) { oops('roomOops', new Error('Ask everyone first, then tick the box.')); return $('agree').focus(); }
  $('listen').disabled = true; $('earNote').textContent = SMALL; try { await hearInto(() => begin(lines, false)); } catch (e) { stopEar(true); oops('roomOops', e); }
  $('listen').disabled = false; draw(); if (ear) $('stopBtn').focus();
};
$('again').onclick = async () => { const v = visit; $('again').disabled = true; oops('roomOops'); try { await hearInto(() => v); } catch (e) { stopEar(true); oops('roomOops', e); } $('again').disabled = false; draw(); if (ear) $('stopBtn').focus(); };
$('stopBtn').onclick = () => { stopEar(); played?.pause(); if (visit) { visit.on = false; visit.trouble = ''; remember(); } $('earNote').textContent = SMALL; oops('roomOops'); go('after'); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && ear) awake(); }); addEventListener('beforeunload', (e) => { if (ear) e.preventDefault(); });

/* A practice visit: real recordings go through the real check. If the check is resting, the answers from our test are shown and say so. */
const SCRIPT = [['hello', 'Good afternoon, doctor. Nice to meet you.', []], ['allergy', 'I have a penicillin allergy.', [[0, 'same', '']]], ['diabetes', 'I’m diabetic, so I have to eat first.', [[3, 'same', '']]], ['surgery-wrong', 'I am not sure about the surgery.', [[2, 'different', 'not sure about']]]], FIX = { 2: ['surgery-right', 'I don’t want to have the operation.', [[2, 'same', '']]], 1: ['pills', 'Last week I quit the blue pills.', [[1, 'same', '']]] };
let resting = false, played = null;
async function playOne([file, text, hits], v) {
  const blob = await (await fetch(`/practice/${file}.mp3`)).blob(), a = played = new Audio(URL.createObjectURL(blob)), done = new Promise((r) => { a.onended = a.onerror = a.onpause = r; setTimeout(r, 6000); }); a.play().catch(() => {}); const back = () => ({ heard: text, hits: hits.map(([line, verdict, voiced]) => ({ line, verdict, differences: voiced ? [{ voiced, by: 'model' }] : [] })) });
  let r; if (resting) r = back(); else try { r = await send(blob, DANA); if (!r.heard) r = back(); } catch (e) { resting = true; $('earNote').textContent = `${e.message} These are the recorded answers from our test.`; r = back(); } await done; URL.revokeObjectURL(a.src); if (v === visit && v.on) take(r, v);
}
$('practice').onclick = async () => { oops('roomOops'); stopEar(true); resting = false; const v = begin(DANA, true); $('earNote').textContent = 'A sample voice plays the interpreter. Each sentence is really heard and checked.'; draw(); $('stopBtn').focus(); await wait(500); for (const s of SCRIPT) { if (v !== visit || !v.on) return; await playOne(s, v); await wait(500); } };

/* ---- the phone speaks ---- */
let crying = 0, last = null;
const voice = new Audio(), said = new Map(), READY = { [stopText(DANA[2])]: '/img/stop.mp3' }, HUSH = URL.createObjectURL(wav(new Float32Array(800), 16000));
/** The line goes out for its voice only when the button is pressed. */
function fetchVoice(text) { if (!said.has(text)) { const p = (READY[text] ? fetch(READY[text]).then((r) => (r.ok ? r.blob() : Promise.reject())) : api('speak', { text })).then((b) => URL.createObjectURL(b)); said.set(text, p); p.catch(() => said.delete(text)); } return said.get(text); }
async function cry(text, line) {
  last = [text, line]; const me = ++crying, c = $('crySay'), w = text.split(' ').map((x) => el('i', x)); c.replaceChildren(...w.flatMap((x) => [x, ' '])); $('cryNote').textContent = 'Getting the voice.'; if (!$('cry').open) $('cry').showModal(); ear?.hush(true); window.speechSynthesis?.cancel();
  voice.src = HUSH; voice.play().catch(() => {});   // phones allow sound only from the press itself, so the player is started now and gets the voice later
  const light = async (sec) => { if (calm) return w.forEach((x) => x.classList.add('on')); const total = w.reduce((n, x) => n + x.textContent.length + 2, 0); for (const x of w) { if (me !== crying) return; x.classList.add('on'); await wait(sec * 1000 * (x.textContent.length + 2) / total); } };
  try {
    const url = await Promise.race([fetchVoice(text), wait(3500).then(() => Promise.reject())]); if (me !== crying) return; voice.src = url; await new Promise((r) => { voice.onloadedmetadata = voice.onerror = r; setTimeout(r, 1500); }); if (me !== crying) return;
    await voice.play(); $('cryNote').textContent = ''; light(Number.isFinite(voice.duration) ? voice.duration : text.length * .065);
  } catch {
    if (me !== crying) return; const mute = () => { if (me === crying) $('cryNote').textContent = 'No voice right now. Show them the screen.'; };
    if (window.speechSynthesis?.getVoices().length) { const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = .95; u.onerror = mute; speechSynthesis.speak(u); $('cryNote').textContent = 'This is your phone’s own voice.'; } else mute(); light(text.length * .068);
  }
}
$('cryAgain').onclick = () => cry(...last); $('cryClose').onclick = () => $('cry').close();
$('cry').onclose = () => { crying++; voice.pause(); window.speechSynthesis?.cancel(); setTimeout(() => ear?.hush(false), 400); refocus(`say:${last[1]}`); if (visit?.on && visit.sample && FIX[last?.[1]] && visit.marks[last[1]].status !== 'said') playOne(FIX[last[1]], visit); };

/* ---- after ---- */
const report = () => visit.list.map((t, i) => { const m = visit.marks[i]; return `${t}\n${m.byHand ? `You marked it right at ${m.at}.` : m.heard ? `${NAME[m.status][1]} at ${m.at}: “${m.heard}”` : 'The phone did not hear this one.'}`; }).join('\n\n');
function drawAfter() {
  const done = visit && !visit.on, n = done ? visit.marks.filter((m) => m.status === 'said').length : 0; $('copy').hidden = $('print').hidden = !done; $('erase').hidden = !done && !lines.length; $('toRoom').hidden = done; $('afterNote').textContent = '';
  $('afterTitle').textContent = !done ? (visit?.on ? 'The visit is still going.' : 'Nothing has been said yet.') : n === visit.list.length ? 'Every line was said right.' : `${n} of ${visit.list.length} said right.`;
  $('afterLead').textContent = !done ? 'After a visit, this page shows what was said for you, line by line.' : visit.pending ? 'Still checking the last words.' : visit.sample ? 'This was the practice visit, with Dana’s lines. Yours will look the same.' : visit.missed ? `${visit.missed === 1 ? 'One piece of the talk' : `${visit.missed} pieces of the talk`} could not be checked, so more may have been said.` : 'Copy or print it if you want to keep it. It is gone when you close this tab.';
  $('sum').replaceChildren(...(done ? visit.list : []).map((t, i) => { const m = visit.marks[i], [c, name] = NAME[m.status], d = el('div', undefined, c); d.append(el('b', t), el('span', m.byHand ? `You marked it right at ${m.at}.` : m.heard ? `${m.at}: “${m.heard}”` : 'The phone did not hear this one.'), el('em', m.status === 'waiting' ? 'Not heard' : name)); return d; }));
}
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(report()); $('afterNote').textContent = 'Copied.'; } catch { $('afterNote').textContent = 'The browser did not allow copying. Print it instead.'; } }; $('print').onclick = () => print();
let sure = 0; $('erase').onclick = (e) => { if (Date.now() - sure > 4000) { sure = Date.now(); e.target.textContent = 'Press again to erase'; setTimeout(() => { e.target.textContent = 'Erase everything'; }, 4000); return; } sure = 0; e.target.textContent = 'Erase everything'; stopEar(true); closeCamera(); played?.pause(); lines = []; visit = null; try { localStorage.removeItem(KEY); sessionStorage.removeItem(NOW); } catch { /* nothing was kept */ }
  $('typed').value = ''; history.replaceState({ erased: true }, '', '#lines'); location.reload(); };   // a fresh page, so no line stays in a window, a voice or a video
addEventListener('pagehide', () => { stopEar(true); closeCamera(); }); go(location.hash.slice(1) || 'lines', false);
if (history.state?.erased) { history.replaceState(null, '', '#lines'); $('none').querySelector('p').textContent = 'Everything is erased from this browser. No lines yet.'; tell('Everything is erased from this browser.'); }
