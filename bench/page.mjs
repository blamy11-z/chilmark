// Writes site/checks.js from the whole-visit results, and prints the numbers used on the page and in the README.
// node bench/page.mjs
import fs from 'node:fs';
const read = (p) => JSON.parse(fs.readFileSync(new URL('../results/path/' + p, import.meta.url), 'utf8')), rows = fs.readFileSync(new URL('./cases.tsv', import.meta.url), 'utf8').trim().split(/\r?\n/).map((l) => l.split('\t')), head = rows.shift();
const at = (n) => { const i = head.findIndex((h) => n.test(h)); if (i < 0) throw new Error('no column ' + n); return i; }, C = Object.fromEntries(rows.map((r) => [r[0], r])), signed = at(/signed|line/i), right = at(/faithful/i), wrong = at(/wrong/i);
const own = ['odd', 'even'].flatMap((h) => read(h + '-visits-after.json').out).filter((o) => o.line >= 0), S = { different: 2, said: 1 };
const list = own.map((o) => ({ id: o.id, w: o.kind === 'wrong' ? 1 : 0, h: o.heard, s: S[o.status] ?? 0, a: C[o.id][signed], v: C[o.id][o.kind === 'wrong' ? wrong : right] })).sort((a, b) => b.w - a.w || a.id.localeCompare(b.id));
fs.writeFileSync(new URL('../site/checks.js', import.meta.url), '// Written by bench/page.mjs from results/path/*-visits-after.json. s: 2 marked as different, 1 ticked, 0 not said yet. w: the voicing was wrong on purpose.\nconst CHECKS=' + JSON.stringify(list) + ';\n');
const n = (w, s) => list.filter((c) => c.w === w && c.s === s).length, f = read('room-fresh.json').sum;
console.log(JSON.stringify({ wrong: { marked: n(1, 2), waiting: n(1, 0), ticked: n(1, 1) }, right: { marked: n(0, 2), waiting: n(0, 0), ticked: n(0, 1) }, fresh: f }, null, 1));
console.log('right lines marked by mistake:', list.filter((c) => !c.w && c.s === 2).map((c) => `${c.id}: ${c.v} -> heard: ${c.h}`));
console.log('wrong lines left waiting:', list.filter((c) => c.w && !c.s).map((c) => `${c.id}: ${c.h}`));
