// The comparison on perfect text: what the check can do when reading makes no mistakes.
// node bench/text-only.mjs <model> [odd|even]
import fs from 'node:fs';
import { prompt, decide } from '../core/compare.js';
const model = process.argv[2], half = process.argv[3] || 'odd';
const [head, ...rows] = fs.readFileSync(new URL('./cases.tsv', import.meta.url), 'utf8').trim().split(/\r?\n/).map((l) => l.split('\t'));
const cases = rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]]))).filter((c) => (+c.id.slice(1) % 2 === 1) === (half === 'odd'));
const jobs = cases.flatMap((c) => [{ ...c, voiced: c.faithful, truth: 'same' }, { ...c, voiced: c.wrong, truth: 'different' }]);
const out = [];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let j; (j = jobs.shift());) {
    const r = await fetch('http://127.0.0.1:8791/', { method: 'POST', body: JSON.stringify({ model, messages: prompt(j.signed, j.voiced) }), signal: AbortSignal.timeout(45000) })
      .then((x) => x.json()).catch((e) => ({ error: String(e), ms: 45000 }));
    out.push({ id: j.id, error: j.error, truth: j.truth, signed: j.signed, voiced: j.voiced, raw: r.text ?? r.error, ms: r.ms, usage: r.usage, ...decide(j.signed, j.voiced, r.text) });
  }
}));
out.sort((a, b) => (a.id + a.truth).localeCompare(b.id + b.truth));
const n = (t, v) => out.filter((o) => o.truth === t && o.verdict === v).length, ms = out.map((o) => o.ms).sort((a, b) => a - b);
const sum = { model, half, caught: n('different', 'different'), wrong: out.length / 2, false_alarms: n('same', 'different'), faithful: out.length / 2, unknown: out.filter((o) => o.verdict === 'unknown').length, median_ms: ms[ms.length >> 1] };
fs.mkdirSync(new URL('../results/text-only/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL(`../results/text-only/${half}-${model.split('/').pop()}.json`, import.meta.url), JSON.stringify({ sum, out }, null, 1));
console.log(JSON.stringify(sum));
for (const o of out) if (o.verdict !== o.truth) console.log(' ', o.id, o.truth, '->', o.verdict, '|', o.signed, '|', o.voiced, '|', JSON.stringify(o.differences), o.verdict === 'unknown' ? String(o.raw).slice(0, 160) : '');
