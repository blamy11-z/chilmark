// Scores the whole path on cached readings.
// node bench/score.mjs <sign: live-iris.5.glance | live-iris.5.gaze | both (live) | sign-iris.5.glance (batch)> <voice: asr.1 | asr.1-hint | whisper> [odd|even]
// "confirmed": the signer checked the line beforehand, so the check starts from the right text and only the voice is read by a machine.
// "both": when two IRIS models disagree about the meaning, the tool says it could not read the signing.
import fs from 'node:fs';
import { ask } from './local.mjs';
import { prompt, decide, words } from '../core/compare.js';
if (process.argv.length < 4) { console.log('node bench/score.mjs <sign> <voice> [odd|even], for example: node bench/score.mjs confirmed whisper even'); process.exit(1); }
const [sign, voice, half = 'odd'] = process.argv.slice(2), MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const dir = new URL('../results/readings/', import.meta.url);
const load = (n) => Object.assign({}, ...fs.readdirSync(dir).filter((f) => f === `${n}.json` || f.startsWith(`${n}-${half}-`)).map((f) => JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'))));
const cacheFile = new URL('../results/answers.json', import.meta.url), cache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : {};
async function compare(a, b) {
  const key = `${a} => ${b}`;
  if (!cache[key]) {
    const r = await ask({ model: MODEL, messages: prompt(a, b) }, 30000);
    if (r.error) throw new Error(r.error);
    cache[key] = { text: r.text, ms: r.ms };
  }
  return decide(a, b, cache[key].text);
}
const [head, ...rows] = fs.readFileSync(new URL('./cases.tsv', import.meta.url), 'utf8').trim().split(/\r?\n/).map((l) => l.split('\t'));
const V = load(`voice-${voice}`), A = sign === 'confirmed' ? Object.fromEntries(rows.map((r) => [r[0], { read: r[2] }])) : load(sign === 'both' ? 'live-iris.5.gaze' : sign), B = sign === 'both' ? load('live-iris.5.glance') : null;
const cases = rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]]))).filter((c) => (+c.id.slice(1) % 2 === 1) === (half === 'odd') && A[c.id] && (!B || B[c.id]));
const jobs = cases.flatMap((c) => ['faithful', 'wrong'].map((k) => ({ ...c, k, truth: k === 'wrong' ? 'different' : 'same' }))).filter((j) => V[`${j.id}-${j.k}`]), out = [];
const total = jobs.length;
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let j; (j = jobs.shift());) {
    const read = A[j.id].read, heard = V[`${j.id}-${j.k}`].read;
    let r = null;
    if (B) { const agree = await compare(read, B[j.id].read); if (agree.verdict !== 'same') r = { verdict: 'unknown', differences: [], reason: 'the two readings disagree' }; }
    r ??= await compare(read, heard);
    const a = new Set(words(read)), b = new Set(words(heard)), both = [...a].filter((w) => b.has(w)).length;
    out.push({ id: j.id, kind: j.error, truth: j.truth, meant: j.signed, read, read2: B?.[j.id].read, said: j[j.k], heard, overlap: +(both / new Set([...a, ...b]).size || 0).toFixed(3), ...r });
  }
}));
fs.writeFileSync(cacheFile, JSON.stringify(Object.fromEntries(Object.entries(cache).sort()), null, 1));
out.sort((x, y) => (x.id + x.truth).localeCompare(y.id + y.truth));
const n = (t, v) => out.filter((o) => o.truth === t && o.verdict === v).length;
const sum = { sign, voice, half, pairs: total, caught: n('different', 'different'), missed: n('different', 'same'), unread_wrong: n('different', 'unknown'), false_alarms: n('same', 'different'), passed: n('same', 'same'), unread_faithful: n('same', 'unknown') };
fs.mkdirSync(new URL('../results/path/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL(`../results/path/${half}-${sign}-${voice}.json`, import.meta.url), JSON.stringify({ sum, out }, null, 1));
console.log(JSON.stringify(sum));
if (process.argv.includes('-v')) for (const o of out) if (o.verdict !== o.truth) console.log(' ', o.id, o.truth, '->', o.verdict, '\n     read :', o.read, o.read2 ? `/ ${o.read2}` : '', '\n     heard:', o.heard, '\n     ', JSON.stringify(o.differences));
