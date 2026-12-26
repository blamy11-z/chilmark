import { api, openCamera, readLine, openEar } from '/live.js'; import { wav } from '/voice.js'; import { STARTS } from '/words.js'; import { qr, pack, unpack } from '/qr.js'; import { weaver } from '/threads.js';
const $ = (i) => document.getElementById(i), el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const DANA = ['I am allergic to penicillin.', 'I stopped taking the blue pills last week.', 'I do not want the surgery.', 'I need to eat something first because I have diabetes.'], MAX = 8, LONG = 160, KEY = 'chilmark.lines', SCAN = 'chilmark.scanned', NOW = 'chilmark.visit', VOICE = 'chilmark.voice', FIRST = 'chilmark.first';
/** Apostrophes are curly on the screen and straight in everything that is sent. */
const curl = (s) => s.replace(/(\w)'(?=\w)/g, '$1’'), flat = (s) => s.replace(/’/g, "'");
const load = () => { try { const a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a.filter((x) => typeof x === 'string' && x.trim()).slice(0, MAX).map(curl) : []; } catch { return []; } };
let lines = load(), editing = -1;
/** One visit: its own copy of the lines, so changing the list later does not rewrite what was said. real: the last visit that was not practice, also while a practice one is on the screen. */
let visit = null, real = null, ear = null, lock = null, queue = Promise.resolve();
const blank = () => ({ status: 'waiting', heard: '', at: '', differences: [], byHand: false, was: [] }), begin = (list, sample) => { visit = { list: [...list], marks: list.map(blank), heard: [], sample, on: true, missed: 0, pending: 0, trouble: '', fresh: null }; if (!sample) real = visit; return visit; };
/** A real visit survives a reload of this tab, and goes when the tab is closed. */
const remember = () => { if (!real) return; try { const { list, marks, heard, missed, pending } = real; sessionStorage.setItem(NOW, JSON.stringify({ list, marks, heard: heard.slice(-40), missed: missed + pending })); } catch { /* it lives until the page closes */ } };
const stored = () => { try { const v = JSON.parse(sessionStorage.getItem(NOW)); if (Array.isArray(v?.list) && v.list.length && v.marks?.length === v.list.length && Array.isArray(v.heard)) return { ...v, marks: v.marks.map((m) => ({ ...m, was: [].concat(m.was || []) })), missed: v.missed || 0, pending: 0, sample: false, on: false, trouble: '', fresh: null }; } catch { /* nothing to bring back */ } return null; };
visit = real = stored();
/** The line that was just removed, until the next change: it can be put back. */
let gone = null;
const keep = () => { gone = null; farewell = ''; try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* a private window: the lines live until it closes */ } };
const oops = (id, e) => { const o = $(id); o.hidden = !e; o.textContent = e?.message || ''; if (e && id === 'oops') o.scrollIntoView({ block: 'nearest' }); }, clock = (v = visit) => v?.sample && v.now ? `${v.now} PM` : new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });   // the practice visit has an hour of its own, the one on the first page

/* ---- a press counts only for what was on the screen when the finger went down ---- */
/** A screen that opens, closes or changes puts another button under the finger. The second tap of a double tap, or a tap that was already on its way when the
 *  lit screen came, is not a choice. So a second press in the same place counts only if the same button, with the same words, is still there. After a change
 *  that came by itself nothing counts for a moment. Keys are left alone, but one that is held down presses a button once. */
const STILL = 400; let moved = -STILL, press = null, pressing = false; const shift = () => { if (!pressing) moved = performance.now(); };
document.addEventListener('click', (e) => {
  if (!e.detail) return; const now = performance.now(), b = e.target.closest?.('button,a,summary'), t = b?.textContent, near = press && now - press.at < STILL && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 44;
  if (now - moved < STILL || (near && b && (b !== press.b || t !== press.t))) { if (near) press.at = now; e.preventDefault(); e.stopPropagation(); return; }
  press = { at: now, x: e.clientX, y: e.clientY, b, t }; pressing = true; setTimeout(() => { pressing = false; });
}, true);
document.addEventListener('keydown', (e) => { if (e.repeat && e.key === 'Enter' && e.target.closest?.('button,summary')) e.preventDefault(); }, true);
/** Back closes the screen on top, like on any phone. For that an open screen needs a step of its own in the history, or Back would leave the app. */
let over = Boolean(history.state?.over), at = history.state?.n || 0; const spot = () => location.hash || '#lines', step = () => { if (!over) { history.pushState({ n: ++at, over: true }, '', spot()); over = true; } },
  leaf = (hash, more) => history.replaceState({ n: at, ...(over && { over }), ...more }, '', hash);   // every step knows its number, so Back and Forward can be told apart
new MutationObserver((all) => { const d = all.filter((m) => m.target.matches('dialog')); if (d.length) shift(); if (d.some((m) => m.target.open)) step(); }).observe(document.body, { subtree: true, attributeFilter: ['open'] });

/* ---- three views ---- */
const VIEWS = ['lines', 'room', 'after'], TITLES = { lines: 'My lines', room: 'In the room', after: 'Summary' };
function go(v, push = true) {
  if (!VIEWS.includes(v)) v = 'lines'; if (v !== 'lines') closeCamera();
  gone = null; for (const x of VIEWS) $(x).hidden = x !== v; document.querySelectorAll('nav button').forEach((b) => b.dataset.go === v ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')); document.title = `${TITLES[v]} · Chilmark`;
  shift(); if (push && location.hash !== '#' + v) { history.pushState({ n: ++at }, '', '#' + v); over = false; } scrollTo(0, 0); $(v).querySelector('h1').focus({ preventScroll: true }); draw(); if (v === 'lines') order();
}
document.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
/** With a screen open, Back closes it and stays. Without one, it goes to the view before, and a step that would show the same view again is passed over. A scanned code still opens. */
addEventListener('popstate', () => {
  const open = [...document.querySelectorAll('dialog[open]')], here = '#' + VIEWS.find((x) => !$(x).hidden), scan = location.hash.startsWith('#take='), was = at, known = history.state; over = Boolean(known?.over); at = known?.n ?? at + 1;
  if (open.length) { later = []; then = null; held = ''; open.forEach((d) => d.close()); if (!scan) { if (spot() !== here) history.pushState({ n: ++at }, '', here); over = false; return step(); } }
  else if (!scan && known && spot() === here) return history.go(at < was ? -1 : 1);
  arrive(); go(location.hash.slice(1), false);
});
/** Lists are drawn anew, so the button that had the keyboard is found again by its name. If it is gone, its line gets the focus, never the same button
 *  of the next line: a second press of Enter would tick, remove or shout something else. */
function refocus(k) { const i = +k.split(':')[1], seen = (q) => [...document.querySelectorAll(q)].filter((e) => e.offsetParent), rows = seen('[data-k^="row:"]'); (seen(`[data-k="${k}"]`)[0] || rows[Math.min(i, rows.length - 1)] || document.querySelector('main:not([hidden]) h1')).focus({ preventScroll: true }); }
const tell = (t) => { $('tell').textContent = t; };
/** Rows that say the same stay where they are, so a press that has begun on one of them is not lost. If other buttons come under the finger, that is a change of the screen. */
const rowsInto = (box, rows) => { const keys = () => [...box.querySelectorAll('button')].map((b) => b.getAttribute('aria-label')).join(), was = keys(); rows.forEach((r, i) => { const old = box.children[i]; if (!old) box.append(r); else if (!old.isEqualNode(r)) old.replaceWith(r); }); while (box.children.length > rows.length) box.lastChild.remove(); if (keys() !== was) shift(); };
function draw() { const k = document.activeElement?.dataset?.k; redraw(); if (k && !document.activeElement?.dataset?.k) refocus(k); }
function redraw() { const n = document.querySelector('nav [data-go=room]'); n.classList.toggle('live', Boolean(ear)); if (ear) n.setAttribute('aria-label', 'In the room, listening now'); else n.removeAttribute('aria-label'); drawLines(); drawRoom(); drawAfter(); }

/* ---- my lines ---- */
let farewell = '';   // what an erase leaves to say, until a line is saved
function drawLines() {
  const rows = lines.map((t, i) => { const li = el('li'), d = el('div'), b = (name, f) => { const x = el('button', name); x.dataset.k = `${name.split(' ')[0]}:${i}`; x.setAttribute('aria-label', `${name}: ${t}`); x.onclick = f; return x; };
    d.append(b('See it signed', () => signBack(t)), b('Change', () => { editing = i; ask(t); }), b('Remove', () => { lines.splice(i, 1); editing = -1; asking(false); oops('oops'); keep(); gone = { t, i }; draw(); refocus('gone:0'); tell(`Removed: ${t}`); })); li.tabIndex = -1; li.dataset.k = `row:${i}`; li.append(el('b', t), d); return li; });
  // the removed line keeps its place, so a second tap finds nothing to remove, and the way back is there
  if (gone) { const li = el('li', undefined, 'taken'), d = el('div'), u = el('button', 'Put it back'), { t, i } = gone; u.setAttribute('aria-label', `Put it back: ${t}`); u.onclick = () => { lines.splice(i, 0, t); keep(); draw(); order(); refocus(`row:${i}`); tell(`Back on the list: ${t}`); }; li.tabIndex = -1; li.dataset.k = 'gone:0'; d.append(u, el('span', 'Removed')); li.append(el('b', t), d); rows.splice(i, 0, li); }
  rowsInto($('mine'), rows);
  const fits = code($('mini')); $('carryTitle').textContent = fits ? 'Put them on your phone.' : 'Your lines don’t fit in one code.'; $('carryNote').textContent = fits ? 'Point its camera at this code. Your lines are inside the code itself, so nothing is uploaded.' : 'Shorten one or two, or type them on the phone.'; $('toPhone').hidden = !fits;
  if (!lines.length) order(); $('none').hidden = lines.length > 0; $('boothTitle').textContent = lines.length ? 'Add another line' : 'Your first line'; $('foot').hidden = !lines.length; $('keptHere').hidden = !lines.length && !gone; $('addMore').hidden = lines.length >= MAX; $('linesTitle').textContent = lines.length ? 'Your lines' : 'What has to come out right?'; $('linesLead').textContent = !lines.length && farewell ? farewell : lines.length ? 'In the room, your phone listens for these.' : 'Save three to six sentences. They are your lines. Sign or type each one, then check every word.'; $('footTitle').textContent = lines.length < 3 ? 'A good start.' : 'Your lines are ready.'; $('count').textContent = visit?.on && !visit.sample ? 'A visit is going on. A new line joins it now, a change or a removal counts from the next one.' : lines.length === 1 ? 'One line so far. Two more and you are ready.' : ''; const full = lines.length >= MAX && editing < 0; if (!reading) $('rec').disabled = full; if (full) $('recNote').textContent = `${MAX} lines is the most. Remove one to add another.`; else if ($('recNote').textContent.startsWith(`${MAX} lines`)) $('recNote').textContent = 'One sentence at a time.';
}
/** The first line is the hardest to begin. A beginning opens the typing box with the caret after it. */
document.querySelectorAll('#begin button').forEach((b) => { b.onclick = () => { mode(false); const f = $('typed'); f.value = b.textContent.replace('…', ' '); f.focus(); f.setSelectionRange(f.value.length, f.value.length); $('booth').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); }; });
/* the same screen, in ASL. Each caption starts with its sentence */
const FILM = { lines: [[0, 'Here you save your lines.'], [1.2, 'Sign to the camera, one sentence. Then you read it in English.'], [4.68, 'If every word is right, press yes.']], room: [[0, 'Put your phone next to your interpreter.'], [2.24, 'If your interpreter makes a mistake, the screen lights up.'], [6.12, 'Then press the button. Your phone speaks for you.'], [9.16, 'Sometimes the app is wrong. If you are not sure, ask your interpreter again.']], after: [[0, 'Here you see what your interpreter said for you.'], [2.88, 'You can print this list.']] };
let film = FILM.lines; const roll = () => { $('aslText').textContent = film[0][1]; $('aslVideo').currentTime = 0; $('aslVideo').play().catch(() => {}); };
$('asl').onclick = () => { const v = VIEWS.find((x) => !$(x).hidden); film = FILM[v]; if (!$('aslVideo').src.endsWith(`asl-${v}.mp4`)) $('aslVideo').src = `/img/asl-${v}.mp4`; $('aslBox').showModal(); roll(); };
$('aslAgain').onclick = roll; $('aslClose').onclick = () => $('aslBox').close(); $('aslBox').onclose = () => $('aslVideo').pause(); $('aslVideo').ontimeupdate = () => { const t = film.findLast(([at]) => $('aslVideo').currentTime >= at)[1]; if ($('aslText').textContent !== t) $('aslText').textContent = t; };
/* a word to the interpreter, before the visit */
const NOTE = 'Hi! I’d like my phone to listen during our appointment. It shows me your words next to a few lines I prepared, so we can fix a slip right away. It isn’t a test of you, and it keeps no recording. Is that OK with you?';
$('toItp').onclick = () => { if (!$('noteText').value) $('noteText').value = NOTE; $('noteSaid').textContent = 'Change anything you like, then send it yourself.'; $('note').showModal(); $('noteCopy').focus(); }; $('noteClose').onclick = () => $('note').close();
$('noteCopy').onclick = async () => { try { await navigator.clipboard.writeText($('noteText').value); $('noteSaid').textContent = 'Copied. Paste it into a message.'; } catch { $('noteText').select(); $('noteSaid').textContent = 'The browser did not allow copying. The text is selected, copy it yourself.'; } };
$('dana').onclick = () => { lines = [...DANA]; keep(); draw(); order(); };
/** Saved lines take the place of the camera, but only from the next time this screen opens, so nothing jumps while lines are being added. */
function order() { $('lines').classList.toggle('have', lines.length > 0); $('lines').classList.remove('adding'); }
$('addMore').onclick = () => { $('lines').classList.add('adding'); $('booth').scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); ($('typeAct').hidden ? $('rec') : $('typed')).focus({ preventScroll: true }); };
const mode = (sign) => { $('bySign').setAttribute('aria-pressed', sign); $('byType').setAttribute('aria-pressed', !sign); $('cam').hidden = $('signAct').hidden = !sign; $('typeAct').hidden = sign; asking(false); oops('oops'); if (!sign) { closeCamera(); $('typed').focus(); } };
$('bySign').onclick = () => mode(true); $('byType').onclick = () => mode(false);
$('typeAct').onsubmit = (e) => { e.preventDefault(); const t = $('typed').value.replace(/\s+/g, ' ').trim(); if (!t) return oops('oops', new Error('Type your line first.')); if (!WORDS.test(t)) return oops('oops', new Error(ENGLISH)); if (lines.length >= MAX && editing < 0) return oops('oops', new Error(`${MAX} lines is the most. Remove one to add another.`)); oops('oops'); ask(t); };

/** While a line is being checked, the question takes the place of the buttons, so it is seen without scrolling. */
function asking(on) { $('ask').hidden = !on; $('booth').classList.toggle('asking', on); $('booth').classList.toggle('fixing', on && editing >= 0); }
/** Every line passes here: the person looks at every word and says yes. */
let draft = []; const WORDS = /[a-z0-9]/i, ENGLISH = 'Write the line in English words. Nothing else can be checked.';
function ask(t) { $('lines').classList.add('adding'); t = curl(t.replace(/\s+/g, ' ').trim()); draft = (t[0].toUpperCase() + t.slice(1)).split(' ').map((w) => ({ w })); asking(true); $('askTitle').textContent = editing < 0 ? 'Is every word right?' : 'Change any word'; $('askNote').textContent = 'Press a word to change it. Empty it to take it out.'; $('no').textContent = editing < 0 ? 'Start again' : 'Leave it as it was'; drawWords(); $('ask').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); $('yes').focus({ preventScroll: true }); }
function drawWords() {
  $('words').replaceChildren(...draft.flatMap((d, i) => { const b = el('button', d.w, d.new ? 'new' : ''); b.setAttribute('aria-label', `Change “${d.w}”`); b.onclick = () => { const f = el('input'); f.value = d.w; f.maxLength = 60; f.size = Math.max(3, d.w.length); f.setAttribute('aria-label', 'New word'); let done = false;
    const save = (stay) => { if (done) return; done = true; const v = f.value.replace(/\s+/g, ' ').trim(); if (!v) draft.splice(i, 1); else if (v !== d.w) draft.splice(i, 1, ...v.split(' ').map((w) => ({ w, new: true }))); drawWords(); if (stay === true) ($('words').querySelectorAll('button')[i] || $('yes')).focus(); }; f.onblur = save; f.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); $('yes').focus(); } if (e.key === 'Escape') { f.value = d.w; save(true); } }; f.oninput = () => { f.size = Math.max(3, f.value.length); }; b.replaceWith(f); f.focus(); f.select(); }; return [b, ' ']; }));
  $('yes').disabled = !draft.length;
}
$('yes').onclick = () => {
  let t = curl(draft.map((d) => d.w).join(' ').trim()); if (!t) return; if (!WORDS.test(t)) return oops('oops', new Error(ENGLISH)); t = t[0].toUpperCase() + t.slice(1); if (!/[.?!]$/.test(t)) t += '.'; if (t.length > LONG) return oops('oops', new Error(`That is ${t.length - LONG === 1 ? 'one character' : `${t.length - LONG} characters`} too long. Make it shorter, or split it into two lines.`));
  if (lines.some((x, i) => i !== editing && x.toLowerCase() === t.toLowerCase())) return oops('oops', new Error('That line is already on your list.'));
  const was = editing; if (editing >= 0) lines[editing] = t; else { lines.push(t); join(t); } editing = -1; oops('oops'); keep(); asking(false); $('typed').value = ''; draw(); const full = lines.length >= MAX; if (!full) $('recNote').textContent = 'Saved. Sign the next one, or take them to the room.'; tell('Line saved.'); if (was >= 0) { order(); return refocus(`row:${was}`); } (full ? document.querySelector('#foot button') : $('typeAct').hidden ? $('rec') : $('typed')).focus();
};
/** A line saved while a visit is going on is listened for from now on. What is changed or removed stays as it is in that visit. */
function join(t) { const v = visit; if (!v?.on || v.sample || v.list.length >= MAX || v.list.some((x) => x.toLowerCase() === t.toLowerCase())) return; v.list.push(t); v.marks.push(blank()); warm(); remember(); }
$('no').onclick = () => { const was = editing; editing = -1; asking(false); oops('oops'); if (was >= 0) { order(); return refocus(`row:${was}`); } ($('typeAct').hidden ? $('rec') : $('typed')).focus(); };

let stream = null, reading = null, tick;
function closeCamera() { reading?.cancel(); reading = null; clearInterval(tick); stream?.getTracks().forEach((t) => t.stop()); stream = null; $('me').srcObject = null; $('ph').hidden = false; $('live').hidden = $('clock').hidden = true; $('rec').textContent = 'Open the camera'; $('rec').disabled = lines.length >= MAX; }
$('rec').onclick = async () => {
  oops('oops'); const b = $('rec');
  if (reading?.signing) { reading.finish(); b.disabled = true; b.textContent = 'Reading your line'; clearInterval(tick); $('clock').hidden = true; return; }
  if (reading) return;
  if (!stream) { b.disabled = true; try { stream = await openCamera($('me')); $('ph').hidden = true; b.textContent = 'Sign a line'; $('recNote').textContent = 'Both hands in the picture. Press, wait for the clock, then sign.'; } catch (e) { oops('oops', e); } b.disabled = false; b.focus(); return; }
  asking(false); b.disabled = true; b.textContent = 'Getting ready'; $('recNote').textContent = 'Wait for the clock.';
  const me = reading = readLine(stream, { onText: (t) => { if (reading === me) { $('live').hidden = false; $('liveText').textContent = t; } },
    onSign: (sec) => { me.signing = true; b.disabled = false; b.textContent = 'I’m done'; b.focus(); $('recNote').textContent = 'Sign now. Press when you are done.'; let left = Math.floor(sec); const c = $('clock'); c.hidden = false; c.textContent = `0:${String(left).padStart(2, '0')}`; tick = setInterval(() => { left = Math.max(0, left - 1); c.textContent = `0:${String(left).padStart(2, '0')}`; if (!left) { clearInterval(tick); c.hidden = true; b.disabled = true; b.textContent = 'Reading your line'; } }, 1000); } });
  try { const t = await me.text; if (reading === me) ask(t); } catch (e) { if (e.code !== 'cancel') oops('oops', e); }
  if (reading === me) { reading = null; clearInterval(tick); $('clock').hidden = $('live').hidden = true; if (stream) { b.disabled = false; b.textContent = 'Sign a line'; $('recNote').textContent = 'Both hands in the picture. Press, wait for the clock, then sign.'; } }
};
const clips = { 'I am allergic to penicillin.': 'm01', 'I stopped taking the blue pills last week.': 'd03', 'I do not want the surgery.': 'd11', 'I need to eat something first because I have diabetes.': 'm13' }, made = new Map();
let asked = 0;
async function signBack(t) {
  const me = ++asked, v = $('backVideo'); $('backText').textContent = t; v.removeAttribute('src'); v.load(); $('back').showModal();
  try { let u = clips[t] ? `/img/${clips[t]}.webm` : made.get(t); if (!u) { $('backNote').textContent = 'The avatar is getting ready. About ten seconds.'; u = (await api('sign', { text: flat(t) })).url; made.set(t, u); setTimeout(() => made.delete(t), 600000); } if (me !== asked) return; v.poster = clips[t] ? `/img/${clips[t]}.webp` : ''; v.src = u; await v.play().catch(() => {}); $('backNote').textContent = 'A machine signs this and can get it wrong. What the phone checks is the English line.'; } catch (e) { if (me === asked) $('backNote').textContent = e.message; }
}
$('backClose').onclick = () => $('back').close(); $('back').onclose = () => { asked++; $('backVideo').pause(); };

/* ---- in the room ---- */
const NAME = { waiting: ['', 'Not heard yet'], said: ['said', 'Said right'], different: ['no', 'Doesn’t match'], unsure: ['late', 'Not sure'] };
/** A line keeps every wrong wording, also after it was put right: the doctor heard them all. */
// what somebody said stands in the serif, like the lines
const quoted = (box, t) => { box.append(...t.split(/(“[^”]*”)/).map((x) => (x[0] === '“' ? el('q', x) : x))); return box; };
const earlier = (m) => (m.was.length ? `Before that, ${m.was.map((x) => `at ${x.at}: “${x.heard}”`).join(', ')}` : ''), wrongs = (m, now = '') => [...m.was, ...(m.status === 'different' ? [{ at: m.at, heard: m.heard, differences: m.differences }] : [])].filter((x, i, a) => x.heard !== now && a.findIndex((y) => y.heard === x.heard) === i), UNSURE = 'More was said after it, and that could not be checked.';
/** Where the words stand in the text, one after another, whole words only. */
const spots = (text, words, from = 0) => { const low = text.toLowerCase(), out = [], letter = (c) => /[\p{L}\p{N}]/u.test(c || ''); for (const w of words.filter(Boolean)) { let i = low.indexOf(w.toLowerCase(), from); while (i >= 0 && (letter(low[i - 1]) || letter(low[i + w.length]))) i = low.indexOf(w.toLowerCase(), i + 1); if (i < 0) continue; out.push([i, i + w.length]); from = i + w.length; } return out; };
const lift = (text, found) => { const p = document.createDocumentFragment(); let at = 0; for (const [a, b] of found.sort((x, y) => x[0] - y[0])) { if (a < at) continue; p.append(text.slice(at, a), el('mark', text.slice(a, b))); at = b; } p.append(text.slice(at)); return p; };
const marked = (text, words) => lift(text, spots(text, words));
const narrow = matchMedia('(max-width:1000px)'); narrow.addEventListener('change', () => draw()); $('key').open = !narrow.matches;
/** What stands on the screen of all that was heard. Two of one's lines can be wrong in one sentence, so every hit brings its own words. */
let seen = [], loom = null, laced = '';
const wrongIn = (h) => (h.to || []).filter((x) => !x.ok).flatMap((x) => spots(h.text, x.words || [], Math.max(0, h.text.toLowerCase().indexOf((x.said || h.text).toLowerCase()))));
/** On a wide screen what was said stands on the left, with a thread to the line it belongs to, and the newest words have to be on the screen: older small talk makes room first, then older lines. On a narrow one a line says itself what was heard for it. */
function hear(heard, wide) {
  const ol = $('heard'), item = (h) => { const li = el('li'); li.append(el('small', wide ? h.at : [h.at, h.note].filter(Boolean).join(' · '))); const said = el(wide && h.to?.length ? 'q' : 'span'); said.append(lift(h.text, wide ? wrongIn(h) : [])); li.append(said); if (wide && h.note) li.append(el('i', h.note)); if (h.to?.length) li.className = 'hers'; return li; };
  if (!wide) { seen = heard.filter((h) => h.note).slice(-6).reverse(); ol.replaceChildren(...seen.map(item)); }
  else {
    const last = (yes) => heard.filter((h) => Boolean(h.to?.length) === yes).slice(-9), keep = new Set([...last(true), ...last(false)]); seen = heard.filter((h) => keep.has(h)); const li = seen.map(item); ol.replaceChildren(...li);
    const tall = li.map((x) => x.offsetHeight), room = innerHeight - 20 - ol.getBoundingClientRect().top - scrollY, over = () => (tall[0] ? seen.length > 4 && tall.reduce((a, b) => a + b, 0) > room : seen.length > 6);
    while (over()) { const i = Math.max(0, seen.findIndex((h, k) => !h.to?.length && k < seen.length - 2)); seen.splice(i, 1); tall.splice(i, 1); li.splice(i, 1)[0].remove(); }
  }
  if (!seen.length) ol.append(el('li', heard.length ? 'Nothing else so far.' : 'Waiting for a voice.', 'none'));
}
addEventListener('resize', () => { if (visit?.on && !narrow.matches) draw(); });
function lace() {
  const box = $('visit'), on = visit?.on && !narrow.matches && !$('room').hidden; if (!on) { laced = ''; return; } loom ||= weaver(box); loom.size();
  const list = seen, items = [...$('heard').children], rows = visit.list.map((_, i) => $('status').querySelector(`[data-k="row:${i}"] b`)), edge = loom.box($('status')).l - 14, mid = (q, h = 12) => [(q.t + q.b) / 2 - h, (q.t + q.b) / 2 + h], key = (h, x) => `${h.at}${h.text}${x.line}`, now = [];
  const first = (e) => { const r = document.createRange(); r.selectNodeContents(e); const q = [...r.getClientRects()], b = loom.box({ getBoundingClientRect: () => q[0] || e.getBoundingClientRect() }); return { ...b, r: Math.max(...q.map((x) => loom.box({ getBoundingClientRect: () => x }).r), b.r) }; };
  const wall = list.map((_, k) => { const e = items[k]?.children[1]; return e ? { ...loom.box(e), r: first(e).r + 14 } : { t: 0, b: 0, r: 0 }; });
  // while one line is wrong, the threads that arrived step back
  const wrongOne = visit.marks.some((m) => m.status === 'different');
  list.forEach((h, k) => { const e = items[k]?.children[1]; if (!e) return; const x = wall[k].r, s = mid(loom.box(e)); if (!h.to?.length) return loom.add(s, s, x, x + (edge - x) * .4, '', { flat: 1, fade: 28, dim: .4, gap: 4, at: -1e5 });
    for (const y of h.to) { const at = laced.includes(key(h, y)) ? -1e5 : 0, b = mid(first(rows[y.line])), half = [(s[0] + b[0]) / 2, (s[1] + b[1]) / 2]; now.push(key(h, y));
      // a thread goes straight past the longer sentences between it and its line, and turns only then
      const past = Math.min(edge - 50, Math.max(x, ...wall.filter((w, j) => j !== k && w.b > Math.min(s[0], b[0]) && w.t < Math.max(s[1], b[1])).map((w) => w.r)));
      if (y.ok) loom.add(s, b, x, edge, '', { flat: 1, gap: 4, at, past, dim: wrongOne ? .2 : 1 }); else { const o = { flat: 1, lost: 1, fade: 32, gap: 4 }; loom.add(s, half, x, past + (edge - past) * .56, '', { ...o, at, past }); if (visit.marks[y.line]?.status === 'different') loom.add(b, half, edge, edge - (edge - past) * .4, '', { ...o, at: at + 200 }); } } });
  visit.marks.forEach((m, i) => { if (m.status === 'waiting' && !list.some((h) => h.to?.some((y) => y.line === i))) { const b = mid(first(rows[i])); loom.add(b, b, edge, edge - 84, '', { flat: 1, fade: 24, dim: .5, gap: 4, at: -1e5 }); } });
  laced = now.join('\n'); loom.start();
}
new ResizeObserver(() => lace()).observe($('visit')); document.fonts?.ready.then(() => lace());
function drawRoom() {
  const on = Boolean(visit?.on), sample = on && visit.sample, none = !on && !lines.length, list = on ? visit.list : none ? DANA : lines, marks = on ? visit.marks : list.map(blank), heard = on ? visit.heard : [], wide = on && !narrow.matches, all = marks.length && marks.every((m) => m.status === 'said');
  const full = on && visit.trouble === 'limit', left = on && visit.trouble === 'left', cut = on && visit.trouble === 'net', lost = full || left || (on && visit.trouble === 'lost'), silent = on && visit.trouble === 'silent', bad = marks.filter((m) => m.status === 'different').length, fixed = sample && !bad && marks.find((m) => m.was.length && m.status === 'said');
  if ($('wrong').open && marks[lit]?.status !== 'different') $('wrong').close(); $('room').classList.toggle('sample', sample); $('visit').classList.toggle('on', on); $('start').hidden = on; $('stopBox').hidden = !on; $('level').hidden = sample || lost; $('again').hidden = !lost || full; const old = !on && real?.heard.length > 0; $('resume').hidden = $('startNote').hidden = !old; $('listen').textContent = old ? 'Start a new visit' : 'Start listening'; $('stopBtn').textContent = sample ? 'End the practice' : lost ? 'End the visit' : 'Stop listening'; $('stopBtn').className = lost || sample || bad ? 'btn line' : 'btn'; $('listen').hidden = $('askFirst').hidden = $('limits').hidden = none; $('mineFirst').hidden = !none; $('practice').className = none ? 'btn' : 'show'; $('practice').textContent = none ? 'Start the practice visit' : 'Try a practice visit';
  $('roomTitle').textContent = full ? 'Today’s checks are used up.' : lost ? 'The microphone stopped.' : silent ? 'No sound is coming in.' : cut ? 'Nothing is being checked.' : on ? (bad ? (bad === 1 ? 'One line doesn’t match.' : `${bad} lines don’t match.`) : all ? 'Every line was said right.' : fixed ? 'Now it is right.' : sample ? 'A practice visit, with sample lines.' : 'Listening.') : none ? 'Try a practice visit first.' : 'Put this screen next to your interpreter.';
  $('roomLead').textContent = full ? `The microphone is off now, and the checks are back at ${backAt()}. What was checked is still here, and you can mark a line yourself.` : left ? 'It stops when you leave this page. What was said until now is still here.' : lost ? 'Another app may have taken it. What was said until now is still here.' : silent ? 'Check that the microphone isn’t muted or covered.' : cut ? 'The check doesn’t answer. It tries again with every sentence. What was said until now is still here.' : bad ? 'Let the phone say your line. Can’t tell? Show this to your interpreter. If it was right, press “They said it right”.' : fixed ? (fixed.byHand ? 'You marked it right. What was heard before stays in your summary.' : `Fixed at ${fixed.at}. The first version stays in your summary.`) : sample ? 'One line will come out wrong. See what you can do then.' : none ? 'These four lines are made up. A sample voice plays the interpreter and gets one of them wrong. No camera or microphone needed.' : `Keep it in view while you watch them. If a line comes out wrong, the whole screen lights up${buzz}. Chilmark keeps no recording.`;
  hear(heard, wide); const here = (m, i) => wide && seen.some((x) => x.at === m.at && x.to?.some((y) => y.line === i && (y.said || x.text) === m.heard));
  const rows = list.map((t, i) => { const m = marks[i], late = on && m.status === 'waiting' && heard.length > 0, [c, n] = NAME[m.status], d = el('div', undefined, `ln ${late ? 'late' : c}`), h = el('div'), p = el('p'); d.tabIndex = -1; d.dataset.k = `row:${i}`; d.setAttribute('role', 'group'); d.setAttribute('aria-label', on ? `${n}: ${t}` : t); h.append(el('b', t)); if (on) h.append(el('em', n, `st ${late ? 'late' : c}`)); d.append(h);
    if (m.byHand) p.textContent = `You marked it right at ${m.at}.`; else if (m.heard) { if (m.status === 'different') { p.className = 'voiced'; p.append(el('small', `Heard instead, at ${m.at}`)); } else p.append(`${m.at}: `); const said = marked(m.heard, m.differences.map((x) => x.voiced || '')); if (m.status === 'different') p.append(said); else { const q = el('q', '“'); q.append(said, '”'); p.append(q); } } if (!m.byHand && here(m, i)) p.classList.add('there'); if (p.childNodes.length) d.append(p); if (m.status === 'unsure') d.append(el('p', UNSURE)); if (earlier(m)) d.append(quoted(el('p', undefined, m.was.every((x) => here(x, i)) ? 'was there' : 'was'), earlier(m)));
    if (on && m.status !== 'said') { const a = el('div', undefined, 'do'), s = el('button', 'Let the phone say it'); s.dataset.k = `say:${i}`; s.setAttribute('aria-label', `${s.textContent}: ${t}`); s.onclick = () => cry(visit.marks[i].status === 'different' ? 'stop' : 'ask', i); const r = el('button', 'They said it right'); r.dataset.k = `ok:${i}`; r.setAttribute('aria-label', `They said it right: ${t}`); r.onclick = () => { const k = visit.marks; k[i] = { ...blank(), status: 'said', byHand: true, at: clock(), was: wrongs(k[i]), before: { ...k[i], before: undefined } }; remember(); draw(); refocus(`row:${i}`); tell(`You marked it right: ${t}`); }; a.append(s, r); d.append(a); }
    if (on && m.byHand && m.before) { const a = el('div', undefined, 'do'), u = el('button', 'Undo'); u.dataset.k = `undo:${i}`; u.setAttribute('aria-label', `Undo, it was not said right: ${t}`); u.onclick = () => { const k = visit.marks, { before } = k[i]; if (!before) return; k[i] = before; remember(); draw(); refocus(`row:${i}`); tell(`${NAME[before.status][1]}: ${t}`); }; a.append(u); d.append(a); } return d; });
  // on a phone the line that went wrong comes first, so its button is on the screen without scrolling
  if (narrow.matches) rows.sort((a, b) => b.classList.contains('no') - a.classList.contains('no')); rowsInto($('status'), rows);
  // words about one of the lines stand under that line, so here is only the rest
  $('key').hidden = on; $('heard').hidden = $('earTitle').hidden = $('earNote').hidden = !on; $('earTitle').textContent = wide ? 'Heard in the room' : 'Also heard in the room'; lace();
}
const hit = (line, h) => ({ line, ok: h.verdict === 'same', said: h.said || '', words: h.verdict === 'same' ? [] : (h.differences || []).map((x) => x.voiced || '') });
function take(r, v, t = Date.now()) {
  if ((v !== visit && v !== real) || !r.heard) return; const at = clock(v), here = v === visit; v.heard.push({ at, text: r.heard, note: r.other && !v.sample ? 'Said to you, not for you' : r.unread ? (r.hits.length ? 'Part of this could not be checked' : 'Could not be checked, ask for it again') : r.hits.length ? '' : 'Not one of your lines', to: r.hits.map((h) => hit(h.line, h)) }); if (r.unread) v.missed++;
  for (const h of r.hits) { const ok = h.verdict === 'same'; mark(v, h.line, { status: ok ? 'said' : 'different', heard: h.said || r.heard, at, differences: h.differences }); }
  if (r.unread) doubt(v, t, r.doubt);
  if (r.hits.length && here) tell(r.hits.map((h) => `${NAME[h.verdict === 'same' ? 'said' : 'different'][1]}: ${v.list[h.line]}${h.verdict === 'same' ? '' : ` Heard: ${h.said || r.heard}`}`).join(' ')); remember(); draw(); return follow(r, v, t);
}
/** Both sentences and the button have to be on the lit screen at once, and the longest word whole, so the letters give way on a small phone. */
const wider = (...e) => e.some((x) => x.scrollWidth > x.clientWidth + 1 || x.getBoundingClientRect().right > innerWidth - 21);
function fit() { const d = $('wrong'), e = [$('wrongLine'), $('wrongWords')]; if (!d.open) return; d.style.removeProperty('--w'); d.classList.remove('torn', 'tight'); let w = parseFloat(getComputedStyle(e[0]).fontSize); while ((d.scrollHeight > d.clientHeight || wider(...e)) && w > (innerHeight < 600 ? 16 : 20)) d.style.setProperty('--w', `${w -= 1}px`); d.classList.toggle('torn', wider(...e)); d.classList.toggle('tight', d.scrollHeight > d.clientHeight); d.scrollTop = 0; } addEventListener('resize', fit);
/** The words the room has to read from across it: as large as this screen can hold. */
function fill() { const d = $('cry'), s = $('crySay'); if (!d.open) return; d.classList.remove('torn'); let c = Math.min(innerWidth * .27, innerHeight * .3, 210); do d.style.setProperty('--c', `${c}px`); while ((d.scrollHeight > d.clientHeight || s.scrollWidth > s.clientWidth) && (c -= 2) > 22); d.classList.toggle('torn', wider(s)); } addEventListener('resize', fill);
/** The signer watches the interpreter, not the phone. So the whole screen lights up, without blinking, and stays lit until a button is pressed or the line comes out right. */
let lit = -1, later = [];
function alarm(i) {
  if ($('cry').open ? i !== last?.[1] : $('wrong').open && i !== lit) { if (!later.includes(i)) later.push(i); return; } if ($('cry').open) return;
  const m = visit.marks[lit = i], t = visit.list[i]; $('wrongLine').textContent = t; $('wrongAt').textContent = `Heard instead, at ${m.at}`; $('wrongFirst').textContent = `The phone says “${OPEN[first]}” and then your line.`; $('wrongWords').replaceChildren(marked(m.heard, m.differences.map((x) => x.voiced || ''))); $('wrong').classList.toggle('long', m.heard.length + t.length > 120); $('wrong').classList.toggle('short', Math.max(m.heard.length, t.length) < 41 && !/\S{11}/.test(`${t} ${m.heard}`));
  if (!$('wrong').open) $('wrong').showModal(); fit(); $('wrongSay').focus();
}
/** The free checks are counted by the UTC day. The hour is said in the visitor's own time. */
const backAt = () => new Date(new Date().setUTCHours(24, 0, 0, 0)).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
/** A check that has stopped must not look like a good visit. It fills the screen, buzzes, and goes away by itself when the check is back. */
const HALT = {
  net: ['Nothing is being checked.', () => 'The check doesn’t answer, so what is said now is not checked. Is your phone online? This screen goes away when it works again.', 'Back to my lines'], silent: ['No sound is coming in.', () => 'So nothing is being checked. See if the microphone is muted or covered. This screen goes away when it hears the room.', 'Back to my lines'],
  lost: ['The microphone stopped.', () => 'Another app may have taken it, so nothing is being checked. What was said until now is still here.', 'Listen again'], limit: ['Today’s checks are used up.', () => `Nothing more is checked today. The free checks are back at ${backAt()}. What was checked is still here.`, 'Back to my lines'] };
let held = '';
function halt(kind) {
  held = ''; const d = $('halt'); if (!kind) { if (d.open) d.close(); return; } if ($('cry').open || $('wrong').open) { held = kind; return; }
  const [title, text, press] = HALT[kind]; $('haltTitle').textContent = title; $('haltText').textContent = text(); $('haltOk').textContent = press; $('haltOk').onclick = () => { d.close(); if (kind === 'lost') $('again').click(); }; if (!d.open) d.showModal(); navigator.vibrate?.([220, 90, 220]);
}
const trouble = (v, kind) => { const was = v.trouble; v.trouble = kind; if (v === visit && v.on && !v.sample && kind !== was) halt(kind); };
addEventListener('offline', () => { if (ear && visit?.on && !visit.sample) { trouble(visit, 'net'); draw(); } }); addEventListener('online', () => { if (visit?.trouble === 'net') { trouble(visit, ''); draw(); } });
/** Two lines can go wrong in one sentence. The second one waits its turn. */
const another = () => { if ($('cry').open || $('wrong').open) return; for (let i; (i = later.shift()) !== undefined;) if (visit?.on && visit.marks[i]?.status === 'different') { alarm(i); return; } if (held) halt(held); };
$('wrong').onclose = another; $('wrongSay').onclick = () => { const i = lit; $('wrong').close(); cry('stop', i); }; $('wrongBack').onclick = () => { later = []; $('wrong').close(); refocus(`row:${lit}`); }; $('wrong').oncancel = () => { const i = lit; setTimeout(() => { if (!$('wrong').open && !$('cry').open && !$('halt').open) refocus(`row:${i}`); }); }; $('wrongOk').onclick = () => { $('wrong').close(); document.querySelector(`[data-k="ok:${lit}"]`)?.click(); };
const buzz = navigator.vibrate && matchMedia('(pointer:coarse)').matches ? ' and the phone buzzes' : '';
const mark = (v, i, m) => { v.marks[i] = { ...blank(), ...m, was: wrongs(v.marks[i], m.heard) }; if (v !== visit) return; if (m.status !== 'said') navigator.vibrate?.([220, 90, 220]); if (m.status === 'different' && v.on) alarm(i); if ($('cry').open && last?.[1] === i) $('cryNote').textContent = m.status === 'said' ? 'They just said it right.' : `Heard: “${m.heard}”`; };
/** How long after a tick the next words are still held against it. */
const PAUSE = 30000, ticked = (v, x) => { const m = v.marks[x.line]; return m.status === 'said' && !m.byHand && m.heard === x.said; };
/** Words that could not be checked may have taken back the line said just before them, or a line they name. Such a tick becomes "Not sure". A mark made by hand stays. */
function doubt(v, t, named = []) {
  const near = v.fresh && !named.length && t - v.fresh.t < PAUSE ? v.fresh.list.filter((x) => ticked(v, x)).map((x) => x.line) : [];
  for (const i of [...near, ...named]) { const m = v.marks[i]; if (m.status !== 'said' || m.byHand) continue; mark(v, i, { status: 'unsure', heard: m.heard, at: m.at }); if (v === visit) tell(`${NAME.unsure[1]}: ${v.list[i]} ${UNSURE}`); }
}
/** "I don't want the surgery." A pause. "No, that's wrong." The second piece names no line, so it is held against the lines ticked just before it. */
async function follow(r, v, t) {
  const f = v.fresh, now = v.heard.at(-1), list = f && r.loose && t - f.t < PAUSE ? f.list.filter((x) => ticked(v, x)) : [];
  if (list.length) {
    const form = new FormData(); form.set('lines', JSON.stringify(list.map((x) => flat(v.list[x.line])))); form.set('after', JSON.stringify(list.map((x) => flat(x.said)))); form.set('text', flat(r.loose)); if (f.asked) form.set('asked', flat(f.asked));
    let hits; try { hits = (await hearing(form)).hits; } catch { v.missed++; hits = list.map((_, line) => ({ line, verdict: 'unknown', said: `${list[line].said} ${r.loose}`, differences: [] })); } if (v !== visit && v !== real) return;
    for (const h of hits) if (h.verdict !== 'same') { const i = list[h.line].line, status = h.verdict === 'different' ? 'different' : 'unsure'; mark(v, i, { status, heard: h.said, at: clock(v), differences: h.differences }); (now.to ||= []).push(hit(i, h)); now.note = 'About the line before it'; if (v === visit) tell(`${NAME[status][1]}: ${v.list[i]} Heard: ${h.said}`); } remember(); draw();
  }
  const same = r.hits.filter((h) => h.verdict === 'same').map((h) => ({ line: h.line, said: h.said || r.heard })); if (same.length) v.fresh = { t, list: same, asked: '' }; else if (r.hits.length) v.fresh = null; else if (f && r.heard) f.asked = r.other ? r.heard : '';
}
const SMALL = $('earNote').textContent, tip = (t = '') => { $('roomTip').hidden = !t; $('roomTip').textContent = t; if (t) $('earNote').textContent = 'A sample voice plays the interpreter.'; };
/** The service writes a straight apostrophe, the page a curly one. It goes back to the service the way it came. */
const hearing = (form) => api('hear', form).then((r) => JSON.parse(curl(JSON.stringify(r))));
const send = (blob, list) => { const f = new FormData(); f.set('lines', JSON.stringify(list.map(flat))); f.set('audio', blob, 'room.wav'); return hearing(f).catch((e) => { if (e.code !== 'offline') throw e; return wait(1200).then(() => hearing(f)); }); };
/** Changes with every start and stop. A microphone that opens late, after a stop, finds another number and is closed again. */
let turn = 0;
const awake = async () => { lock = await navigator.wakeLock?.request('screen').catch(() => null); }, stopEar = (drop) => { turn++; ear?.close(drop); ear = null; lock?.release?.().catch(() => {}); lock = null; };
/** Pieces are sent at once and taken in the order they were said. What is still on its way when the visit ends is waited for. */
const piece = (v) => (sound) => { if (v !== visit || !v.on) return; const job = send(sound, v.list), t = Date.now(); v.pending++; job.catch(() => {}); queue = queue.then(async () => { try { const r = await job; v.failed = 0; if (v.trouble === 'net') trouble(v, ''); if (v === visit) oops('roomOops'); await take(r, v, t); } catch (e) { v.missed++; v.heard.push({ at: clock(), text: 'Something was said here.', note: 'Could not be checked, ask for it again' }); doubt(v, t); if (v === visit) { if (/^limit_(day|visitor)$/.test(e.code) && v.on) { stopEar(true); trouble(v, 'limit'); } else { v.failed = (v.failed || 0) + 1; if (v.on && ear && (e.code === 'offline' || v.failed > 1)) trouble(v, 'net'); } oops('roomOops', /limit|net/.test(v.trouble) ? null : e); } } v.pending--; remember(); if (v === visit) draw(); }); };
const level = (x, on) => { const l = $('level'); l.classList.toggle('on', on); [...l.children].forEach((b, i) => { b.style.transform = `scaleY(${Math.max(.16, Math.min(1, x * [.6, .9, 1.1, .85, .55][i] * 1.2))})`; }); };
const hearInto = async (get) => {
  stopEar(true); const mine = turn, early = []; let v = null;
  const got = await openEar((x) => (v ? piece(v)(x) : early.push(x)), level, (kind) => { if (!v || v !== visit || mine !== turn) return; if (kind === 'lost') stopEar(); trouble(v, kind === 'back' ? '' : kind); draw(); });
  if (mine !== turn) return got.close(true); ear = got; v = get(); v.trouble = ''; v.failed = 0; halt(''); warm(); early.forEach(piece(v)); await awake(); if (mine !== turn) { lock?.release?.().catch(() => {}); lock = null; }
};
/** Nobody is listened to before the card was shown and answered. The same visit doesn't ask twice. */
let then = null, agreed = null; const askFirst = (f) => { then = f; oops('roomOops'); $('card').showModal(); };
$('cardClose').onclick = () => $('card').close(); $('cardYes').onclick = () => { $('card').close(); then?.(); then = null; }; $('mineFirst').onclick = () => go('lines');
const listen = async (b, get) => { oops('roomOops'); b.disabled = true; $('earNote').textContent = SMALL; tip(); try { await hearInto(get); agreed = real; } catch (e) { stopEar(true); oops('roomOops', e); } b.disabled = false; draw(); begun(); };
/** The reason it did not start is brought to the middle of the screen: on a phone it stood below the edge. */
const begun = () => { if (ear) settle(); else if (!$('roomOops').hidden) $('roomOops').scrollIntoView({ block: 'center' }); };
$('listen').onclick = () => askFirst(() => listen($('listen'), () => begin(lines, false)));
$('again').onclick = async () => { const v = visit; $('again').disabled = true; oops('roomOops'); try { await hearInto(() => v); } catch (e) { stopEar(true); oops('roomOops', e); } $('again').disabled = false; draw(); begun(); };
const goOn = () => listen($('resume'), () => { visit = real; visit.on = true; return visit; }); $('resume').onclick = () => (agreed && agreed === real ? goOn() : askFirst(goOn));
$('stopBtn').onclick = () => { stopEar(); halt(''); played?.pause(); if (visit) { visit.on = false; visit.trouble = ''; remember(); } $('earNote').textContent = SMALL; tip(); oops('roomOops'); go('after'); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && ear) awake(); }); addEventListener('beforeunload', (e) => { if (ear) e.preventDefault(); });

/** The visit has begun: the way out is under the finger or the keyboard, and the first line is on the screen, not above it. */
const settle = () => { shift(); $('stopBtn').focus({ preventScroll: true }); scrollTo({ top: 0 }); };
/* A practice visit: real recordings go through the real check. If the check is resting, the answers from our test are shown and say so. */
const SCRIPT = [['hello', 'Nice to meet you.', [], '2:03'], ['allergy', 'I have a penicillin allergy.', [[0, 'same', '']], '2:05'], ['diabetes', 'I’m diabetic, so I have to eat first.', [[3, 'same', '']], '2:09'], ['surgery-wrong', 'I am not sure about the surgery.', [[2, 'different', 'am not sure about']], '2:12']], FIX = { 2: ['surgery-right', 'I don’t want to have the operation.', [[2, 'same', '']], '2:13'], 1: ['pills', 'Last week I quit the blue pills.', [[1, 'same', '']], '2:15'] };
/** The server hears one kind of sound only, the one the microphone here makes. */
const plain = async (b) => wav((await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await b.arrayBuffer())).getChannelData(0), 16000);
let resting = false, played = null, acts = [], acting = null; const HONEST = 'A sample voice plays the interpreter. Each sentence is really heard and checked.';
/** The sentences come one at a time and wait while the phone itself speaks. One that was cut short is said again. */
async function act(v) { if (acting === v) return; acting = v; while (v === visit && v.on && acts.length) { if ($('cry').open) { await wait(150); continue; } await playOne(acts.shift(), v); await wait(500); } if (acting === v) acting = null; }
async function playOne(one, v) {
  const [file, text, hits, now] = one;
  const blob = await (await fetch(`/practice/${file}.mp3`)).blob(), a = played = new Audio(URL.createObjectURL(blob)), done = new Promise((r) => { a.onended = a.onerror = a.onpause = r; setTimeout(r, 6000); }); a.play().catch(() => {}); const back = () => ({ heard: text, hits: hits.map(([line, verdict, voiced]) => ({ line, verdict, differences: voiced ? [{ voiced, by: 'model' }] : [] })) });
  let r; if (resting) r = back(); else try { r = await send(await plain(blob), DANA); tip(r.heard ? '' : 'That one did not come through. The mark is from our test.'); if (!r.heard) r = back(); } catch (e) { resting = true; tip(`${/^limit_/.test(e.code) ? 'No live checks left today.' : 'Live check is down.'} Marks are from our test.`); r = back(); } await done; URL.revokeObjectURL(a.src); if (!a.ended && $('cry').open) return acts.unshift(one); if (v === visit && v.on) { v.now = now; await take(r, v); }
}
$('practice').onclick = async () => { oops('roomOops'); stopEar(true); resting = false; tip(); const v = begin(DANA, true); warm(); $('earNote').textContent = HONEST; draw(); settle(); acts = [...SCRIPT]; await wait(500); act(v); };

/* ---- the phone speaks ---- */
let crying = 0, last = null, who = 'female', first = 'stop', tryout = null; try { if (localStorage.getItem(VOICE) === 'male') who = 'male'; if (localStorage.getItem(FIRST) === 'wait') first = 'wait'; } catch { /* the first voice, then */ }
const OPEN = { stop: 'Please stop. That’s not what I signed.', wait: 'One moment, please. That’s not what I signed.', ask: 'One more thing.' }, begins = (kind) => (kind === 'stop' ? first : kind), voice = new Audio(), sounds = new Map(), HUSH = URL.createObjectURL(wav(new Float32Array(800), 16000));
const sound = (key, get) => { if (!sounds.has(key)) { const p = get().then((b) => URL.createObjectURL(b)); sounds.set(key, p); p.catch(() => sounds.delete(key)); } return sounds.get(key); };
const recorded = (name) => sound(name, () => fetch(`/voice/${name}.mp3`).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('No recording.')))));
/** The voice comes back quiet, and a room is not. So the line is turned up to just under the top. */
const louder = async (b) => { try { const a = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(await b.arrayBuffer()), x = a.getChannelData(0), top = x.reduce((m, v) => Math.max(m, Math.abs(v)), .05); return wav(x.map((v) => v * .9 / top), a.sampleRate, 24000); } catch { return b; } };
/** The line goes out for its voice only when the button is pressed. */
const fromServer = (t) => sound(`${who}: ${t}`, () => api('speak', { text: flat(t), voice: who }).then(louder));
/** Dana's four lines are whole recordings. For any other line only the opening words are, so the phone speaks up at once while the line is on its way. */
const take1 = (kind, t) => { const d = who === 'female' || visit?.sample ? DANA.indexOf(t) : -1; return d < 0 ? `open-${begins(kind)}-${who}` : `${begins(kind)}-${d}`; };
const warm = () => visit.list.forEach((t) => ['stop', 'ask'].forEach((k) => recorded(take1(k, t)).catch(() => {})));
const soon = (p, ms) => Promise.race([p, wait(ms).then(() => Promise.reject(new Error('Too late.')))]), note = (t) => { if (!/^(They|Heard)/.test($('cryNote').textContent)) $('cryNote').textContent = t; };
/** Words light up as they are spoken: by the second when it is known, by their length when it is not. */
function light(w, sec, at, me) { if (calm) return w.forEach((x) => x.classList.add('on')); const size = (x) => x.textContent.length + 2, all = w.reduce((n, x) => n + size(x), 0); let n = 0; w.forEach((x, i) => { setTimeout(() => { if (me === crying) x.classList.add('on'); }, 1000 * (at?.length === w.length ? at[i] : sec * n / all)); n += size(x); }); }
async function say(url, w, at, me) {
  voice.onended = null; voice.src = url; await new Promise((r) => { voice.onloadedmetadata = voice.onerror = r; setTimeout(r, 1500); }); if (me !== crying) return;
  const sec = Number.isFinite(voice.duration) ? voice.duration : w.length * .4, over = new Promise((r) => { voice.onended = r; setTimeout(r, sec * 1000 + 2500); }); await voice.play(); if (me === crying) note('Your phone is saying this out loud.'); light(w, sec, at, me); await over;
}
/** A voice that runs on this device, so the line stays here, and that can be understood: an English one, and not the old Windows robots. A Russian or Spanish voice would read English as noise. */
const tongue = () => { const all = (window.speechSynthesis?.getVoices() || []).filter((v) => v.localService === true && /^en/i.test(v.lang) && !(/^Microsoft/i.test(v.name) && !/natural|online/i.test(v.name)) && !/espeak/i.test(v.name)), us = all.filter((v) => /^en[-_]us/i.test(v.lang)); return us.find((v) => /natural|enhanced|premium|samantha/i.test(v.name)) || us[0] || all[0]; };
window.speechSynthesis?.getVoices();   // some browsers load the list only after the first question
/** The last resort: that voice, or only the words on the screen. */
function speakUp(w, me) {
  const text = w.map((x) => x.textContent).join(' '), sec = text.length * .068, mute = () => { if (me === crying) note('No voice right now. Show them the screen.'); };
  const own = tongue(); if (!own) { mute(); light(w, sec, null, me); return Promise.resolve(false); }
  note('Your phone is saying this in its own voice.'); light(w, sec, null, me);
  return new Promise((r) => { const u = new SpeechSynthesisUtterance(text); u.voice = own; u.lang = own.lang; u.rate = .95; u.onerror = () => { mute(); r(false); }; u.onend = () => r(true); setTimeout(r, text.length * 120 + 3000, true); speechSynthesis.speak(u); });
}
/** The microphone is deaf only while the phone itself talks. A correction right after it is heard, with this screen still open. */
const hearAgain = (me) => setTimeout(() => { if (me !== crying) return; ear?.hush(false); note(ear ? 'Listening again.' : 'Your phone said it.'); }, 400);
async function cry(kind, line) {
  last = [kind, line]; const me = ++crying, t = visit.list[line], name = take1(kind, t), whole = !name.startsWith('open-'), words = (x) => x.split(' ').map((y) => el('i', y)), a = words(OPEN[begins(kind)]), b = words(t), from = Date.now(); let left = [...a, ...b], spoke = true;
  const part = (c, list) => { const s = el('span', undefined, c); s.append(...list.flatMap((x) => [x, ' '])); return s; }; $('crySay').replaceChildren(part('op', a), part('own', b)); $('cry').classList.toggle('long', t.length > 80); $('cryNote').textContent = ''; $('cryClose').textContent = !visit.on ? 'Back to the summary' : ear || visit.sample ? 'Back to listening' : 'Back to the visit'; if (!$('cry').open) $('cry').showModal(); fill(); ear?.hush(true); window.speechSynthesis?.cancel(); tryout?.pause(); played?.pause();
  voice.onended = null; voice.src = HUSH; voice.play().catch(() => {});   // phones allow sound only from the press itself, so the player is started now and gets the voice later
  const rest = whole ? null : fromServer(t); rest?.catch(() => {});
  try {
    const first = await soon(recorded(name), 2500); if (me !== crying) return; await say(first, whole ? left : a, STARTS[name], me); if (me !== crying) return;
    if (rest) { left = b; const hold = setTimeout(() => me === crying && note('Getting the voice.'), 250), url = await soon(rest, Math.max(1500, 4000 - (Date.now() - from))).finally(() => clearTimeout(hold)); if (me !== crying) return; note(''); await say(url, b, null, me); }
  } catch { if (me !== crying) return; spoke = await speakUp(left, me); }
  if (me !== crying) return; if (spoke) hearAgain(me); else ear?.hush(false);
}
/** A man should not have to speak in a woman's voice, and how to interrupt is each person's own choice. Pressing one plays it. */
const pick = () => { document.querySelectorAll('[data-who]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.who === who)); document.querySelectorAll('[data-first]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.first === first)); $('whoNow').textContent = `“${OPEN[first]}” in ${who === 'male' ? 'a man’s' : 'a woman’s'} voice.`; }; pick();
document.querySelectorAll('[data-who],[data-first]').forEach((b) => { b.onclick = () => { who = b.dataset.who || who; first = b.dataset.first || first; pick(); try { localStorage.setItem(VOICE, who); localStorage.setItem(FIRST, first); } catch { /* until the page closes */ } tryout?.pause(); tryout = new Audio(`/voice/open-${first}-${who}.mp3`); crying++; ear?.hush(true); const me = crying, over = () => { if (me === crying) unhush(); }; tryout.onended = tryout.onpause = over; tryout.play().catch(over); }; });
$('cryAgain').onclick = () => cry(...last); $('cryClose').onclick = () => $('cry').close();
/** Only if nothing has begun to speak in the meantime: the lit screen can be opened again at once. */
const unhush = () => { const me = crying; setTimeout(() => { if (me === crying) ear?.hush(false); }, 400); };
$('cry').onclose = () => { crying++; voice.pause(); window.speechSynthesis?.cancel(); unhush(); refocus(`say:${last[1]}`); another(); const fix = FIX[last[1]]; if (visit?.on && visit.sample && fix && visit.marks[last[1]].status !== 'said') { if (!acts.includes(fix)) acts.unshift(fix); act(visit); } };

/* ---- after ---- */
const report = () => visit.list.map((t, i) => { const m = visit.marks[i]; return `${t}\n${m.byHand ? `You marked it right at ${m.at}.` : m.heard ? `${NAME[m.status][1]} at ${m.at}: “${m.heard}”${m.status === 'unsure' ? ` ${UNSURE}` : ''}` : 'The phone did not hear this one.'}${earlier(m) ? `\n${earlier(m)}` : ''}`; }).join('\n\n');
function drawAfter() {
  const done = visit && !visit.on, count = (s) => (done ? visit.marks.filter((m) => m.status === s).length : 0), n = count('said'), wrong = count('different'), silent = count('waiting'); $('copy').hidden = $('print').hidden = $('gone').hidden = !done; $('erase').hidden = !done && !lines.length;
  const room = ['Go to the room', () => go('room')], next = !done ? room : visit.sample ? (lines.length ? ['Start a real visit', () => go('room')] : ['Save my own lines', () => go('lines')]) : n < visit.list.length && !visit.pending ? ['Go on with this visit', () => { go('room'); $('resume').click(); }] : null; $('toRoom').hidden = !next; if (next) [$('toRoom').textContent, $('toRoom').onclick] = next; $('afterNote').textContent = '';
  $('afterTitle').textContent = !done ? (visit?.on ? 'The visit is still going.' : 'Nothing has been said yet.') : visit.pending ? 'One moment.' : n === visit.list.length ? 'Every line was said right.' : wrong ? (wrong === 1 ? 'One line never came out right.' : `${wrong} lines never came out right.`) : silent ? (silent === 1 ? 'One line was not heard.' : `${silent} lines were not heard.`) : 'Not every line could be checked.';
  const late = done ? visit.marks.filter((m) => m.status === 'said' && !m.byHand && m.was.length).length : 0, sum = `${n} of ${visit?.list.length} ${n === 1 || visit?.list.length === 1 ? 'was' : 'were'} said right${wrong && silent ? `, ${silent} not heard` : ''}. ${late ? `${n === 1 ? 'It was' : late === 1 ? 'One of them was' : `${late} of them were`} wrong the first time. ` : ''}`; $('afterLead').textContent = (done && !visit.pending && (n < visit.list.length || late) ? sum : '') + (!done ? 'After a visit, this page shows what was said for you, line by line.' : visit.pending ? 'Still checking the last words.' : visit.sample ? 'This was the practice visit. After a real one you see your own lines here.' : visit.missed ? `${visit.missed === 1 ? 'One piece of the talk' : `${visit.missed} pieces of the talk`} could not be checked, so more may have been said.` : 'This is what was said for you, and when.');
  $('sum').replaceChildren(...(done ? visit.list : []).map((t, i) => { const m = visit.marks[i], [c, name] = NAME[m.status], d = el('div', undefined, c), s = quoted(el('span'), m.byHand ? `You marked it right at ${m.at}.` : m.heard ? `${m.at}: “${m.heard}”${m.status === 'unsure' ? ` ${UNSURE}` : ''}` : 'The phone did not hear this one.'); if (earlier(m)) s.append(quoted(el('i'), earlier(m))); if (m.status !== 'said' && !visit.pending) { const no = m.status === 'different', b = el('button', 'Let the phone say it', 'btn'); b.dataset.k = `say:${i}`; b.setAttribute('aria-label', `${b.textContent}: ${t}`); b.onclick = () => cry(no ? 'stop' : 'ask', i); const a = el('div', undefined, 'still'); a.append(el('p', 'Still in the room?'), b); s.append(a); d.classList.add('open'); } d.append(el('b', t), s, el('em', m.status === 'waiting' ? 'Not heard' : name, `st ${c || 'late'}`)); return d; }).sort((a, b) => b.classList.contains('open') - a.classList.contains('open')));
  // one filled button: the line that can still be said, or else what comes next. Tab meets it in the order it is seen
  const says = [...$('sum').querySelectorAll('.still .btn')], main = !done || visit.sample ? $('toRoom') : says[0] || $('copy'); [...says, $('copy'), $('toRoom')].forEach((b) => b.classList.toggle('line', b !== main)); const before = main === $('toRoom'), foot = $('copy').parentNode; if (before !== (foot.firstElementChild === $('toRoom'))) { if (before) foot.prepend($('toRoom')); else $('print').after($('toRoom')); }
}
$('copy').onclick = async () => { try { await navigator.clipboard.writeText(report()); $('afterNote').textContent = 'Copied.'; } catch { $('afterNote').textContent = 'The browser did not allow copying. Print it instead.'; } }; $('print').onclick = () => print();
/** A fresh page, so no line stays in a window, a voice or a video. Other tabs of this browser are erased too. Only the note that a code was once opened here stays:
 *  its address is still in the browser's history, so every later erase has to say so too. */
const tabs = window.BroadcastChannel ? new BroadcastChannel('chilmark') : null; function wipe() { stopEar(true); closeCamera(); played?.pause(); lines = []; visit = real = null; try { localStorage.removeItem(KEY); localStorage.removeItem(VOICE); localStorage.removeItem(FIRST); sessionStorage.removeItem(NOW); } catch { /* nothing was kept */ } $('typed').value = ''; leaf('#lines', { erased: true }); location.reload(); } if (tabs) tabs.onmessage = (e) => { if (e.data === 'erase') wipe(); };
const reread = () => { gone = null; lines = load(); if (editing >= 0) { editing = -1; asking(false); } draw(); }; addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) reread(); });
let sure = 0; $('erase').onclick = (e) => { if (Date.now() - sure < 700) return; if (Date.now() - sure > 4000) { sure = Date.now(); e.target.textContent = 'Press again to erase'; setTimeout(() => { e.target.textContent = 'Erase my lines and this visit'; }, 4000); return; } sure = 0; e.target.textContent = 'Erase my lines and this visit'; tabs?.postMessage('erase'); wipe(); };
/** Leaving the page closes the microphone. The browser may bring this same page back with its Back button, and then it has to say so. */
addEventListener('pagehide', () => { if (visit?.on) { if (visit.sample) visit.on = false; else visit.trouble = 'left'; } stopEar(true); played?.pause(); closeCamera(); remember(); }); addEventListener('pageshow', (e) => { if (e.persisted) reread(); });

/* ---- from the computer to the phone ---- */
/** The lines as a code, drawn here in the browser. Nothing when they are too long for one. */
function code(box) { const m = lines.length ? qr(`${location.origin}/app#take=${pack(lines.map(flat))}`) : null, n = m && m.length + 8; box.hidden = !m; box.innerHTML = m ? `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path d="${m.map((r, y) => r.map((on, x) => (on ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')).join('')}"/></svg>` : ''; return m; }
$('toPhone').onclick = () => { const m = code($('code')); $('sendTitle').textContent = m ? 'Point your phone’s camera here.' : 'Your lines don’t fit in one code.'; $('sendNote').textContent = m ? 'Your lines are inside this code itself, so nothing is uploaded. Show it only to your own phone.' : 'Shorten one or two, or type them on the phone.'; $('send').showModal(); };
$('sendClose').onclick = () => $('send').close();
/** Opened with that code. The lines are shown first: whatever is on the list counts as checked by the person. */
let coming = [];
function arrive() {
  if (location.hash === '#try') return leaf('#room');   // the first page's button
  const s = /^#take=([\w-]+)$/.exec(location.hash)?.[1]; if (!s) return; leaf('#lines'); try { localStorage.setItem(SCAN, '1'); } catch { /* then it is not mentioned */ }
  const all = unpack(s).map((t) => curl(t.replace(/\s+/g, ' ').trim())).filter((t, i, a) => WORDS.test(t) && t.length <= LONG && a.indexOf(t) === i), fresh = all.filter((t) => !lines.some((x) => x.toLowerCase() === t.toLowerCase())), n = (coming = fresh.slice(0, MAX - lines.length)).length;
  $('takeTitle').textContent = n ? 'Save these lines on this phone?' : fresh.length ? 'There is no room for them here.' : all.length ? 'These lines are already here.' : 'There are no lines in that code.'; $('takeList').replaceChildren(...coming.map((t) => el('li', t))); $('takeList').hidden = !n;
  $('takeNote').textContent = n && n === fresh.length ? 'Read them first. Your interpreter is checked against these words.' : fresh.length ? `${MAX} lines is the most${n ? `, so only ${n === 1 ? 'this one fits' : 'these fit'}` : '. Remove some, then scan again'}.` : ''; $('takeYes').hidden = !n; $('takeNo').textContent = n ? 'Not now' : 'Close'; if (!$('take').open) $('take').showModal();
}
$('takeNo').onclick = () => $('take').close(); $('takeYes').onclick = () => { lines.push(...coming); coming.forEach(join); keep(); $('take').close(); draw(); order(); tell(`Saved: ${coming.join(' ')}`); $('lines').querySelector('h1').focus({ preventScroll: true }); };
const erased = Boolean(history.state?.erased); if (erased) leaf('#lines'); arrive(); if (!VIEWS.includes(location.hash.slice(1))) leaf('#lines'); go(location.hash.slice(1), false);
if (erased) {
  // a page can't take its own address out of the browser's history, and the address of a scanned code holds the lines
  let scanned = false; try { scanned = Boolean(localStorage.getItem(SCAN)); } catch { /* nothing was kept */ }
  farewell = scanned ? 'Your lines are erased here. But the address of the code you scanned holds lines too, and your browser keeps it in its history. Clear it there.' : 'Everything is erased from this browser.'; draw(); tell(farewell);
}
