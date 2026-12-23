// The usual cheap way: call two sentences different when they share too few words. Same recordings, same confirmed lines.
// The threshold is picked on the odd half, where it can only look better than it is, and then used once on the even half.
import fs from 'node:fs';
const load = (h) => JSON.parse(fs.readFileSync(new URL(`../results/path/${h}-confirmed-whisper.json`, import.meta.url), 'utf8')).out;
const score = (out, t) => ({ caught: out.filter((o) => o.truth === 'different' && o.overlap < t).length, false_alarms: out.filter((o) => o.truth === 'same' && o.overlap < t).length, of: out.length / 2 });
const odd = load('odd'), even = load('even'); let best = { right: -1 };
for (let t = 0.05; t <= 1; t += 0.05) { const s = score(odd, t), right = s.caught + s.of - s.false_alarms; if (right > best.right) best = { t: +t.toFixed(2), right }; }
const r = { threshold: best.t, odd: score(odd, best.t), even: score(even, best.t) }; fs.writeFileSync(new URL('../results/path/word-overlap.json', import.meta.url), JSON.stringify(r, null, 1)); console.log(JSON.stringify(r));
for (const h of ['odd', 'even']) console.log(h, 'ours', JSON.stringify(JSON.parse(fs.readFileSync(new URL(`../results/path/${h}-confirmed-whisper.json`, import.meta.url), 'utf8')).sum));
