// Whole visits: four confirmed lines, then eight sentences in a row (right, wrong, and about something else).
// node bench/visits.mjs [odd|even]. The voice is the cached Whisper reading.
import fs from 'node:fs';
import { ask } from './local.mjs';
import { start, hear, routed, routePrompt } from '../core/visit.js';
import { prompt } from '../core/compare.js';
const llm = async (messages) => { const r = await ask({ model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast', messages }); if (r.error) throw new Error(r.error); return r; };
const half = process.argv[2] || 'odd', V = JSON.parse(fs.readFileSync(new URL('../results/readings/voice-whisper.json', import.meta.url), 'utf8'));
const [, ...rows] = fs.readFileSync(new URL('./cases.tsv', import.meta.url), 'utf8').trim().split(/\r?\n/).map((l) => l.split('\t'));
const C = rows.filter((r) => (+r[0].slice(1) % 2 === 1) === (half === 'odd')), out = [];
const visits = []; for (let i = 0; i + 4 <= C.length; i += 4) visits.push([C.slice(i, i + 4), C[(i + 5) % C.length], C[(i + 9) % C.length]]);
await Promise.all(visits.map(async ([four, x, y], n) => {
  const lines = four.map((r) => r[2]), say = [...four.map((r, i) => ({ id: r[0], kind: (i + n) % 2 ? 'wrong' : 'faithful', line: i })), { id: x[0], kind: 'faithful', line: -1 }, { id: y[0], kind: 'wrong', line: -1 }, ...four.map((r, i) => ({ id: r[0], kind: (i + n) % 2 ? 'faithful' : 'wrong', line: i }))];
  for (const s of say) {
    const heard = V[`${s.id}-${s.kind}`].read, first = await llm(routePrompt(lines, heard)), about = routed(start(lines), first.text), found = await Promise.all((about || []).map((i) => llm(prompt(lines[i], heard))));
    const st = hear(start(lines), heard, about, Object.fromEntries((about || []).map((i, k) => [i, found[k].text]))), hit = about || [], own = s.line >= 0 ? st.lines[s.line] : null;
    out.push({ visit: n, ...s, heard, hit, status: own?.status, others: hit.filter((i) => i !== s.line), want: s.line < 0 ? 'none' : s.kind === 'wrong' ? 'different' : 'said', ms: first.ms + Math.max(0, ...found.map((f) => f.ms)), raw: [first.text, ...found.map((f) => f.text)].join(' ') });
  }
}));
const own = out.filter((o) => o.line >= 0), c = (f) => out.filter(f).length;
const sum = { half, visits: visits.length, sentences: out.length, wrong: c((o) => o.want === 'different'), caught: c((o) => o.want === 'different' && o.status === 'different'), slipped_as_said: c((o) => o.want === 'different' && o.status === 'said'), not_linked: c((o) => o.line >= 0 && o.status === 'waiting'), right: c((o) => o.want === 'said'), ticked: c((o) => o.want === 'said' && o.status === 'said'), false_alarms: c((o) => o.want === 'said' && o.status === 'different'), unrelated: c((o) => o.line < 0), unrelated_linked: c((o) => o.line < 0 && o.hit.length), other_line_touched: own.filter((o) => o.others.length).length, median_ms: out.map((o) => o.ms).sort((a, b) => a - b)[out.length >> 1] };
fs.writeFileSync(new URL(`../results/path/${half}-visits.json`, import.meta.url), JSON.stringify({ sum, out }, null, 1));
console.log(JSON.stringify(sum));
for (const o of out) if ((o.line >= 0 && o.status !== o.want) || o.others.length || (o.line < 0 && o.hit.length)) console.log(' ', o.id, o.kind, '->', o.status ?? 'unrelated', 'hit', o.hit, '|', o.heard, '|', String(o.raw).slice(0, 200));
