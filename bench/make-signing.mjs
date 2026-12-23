// Makes the signing clips that are still missing.
import fs from 'node:fs'; import { job } from './api.mjs';
const media = new URL('../../media/raw/', import.meta.url), rows = fs.readFileSync(new URL('./cases.tsv', import.meta.url), 'utf8').trim().split(/\r?\n/).slice(1).map((l) => l.split('\t'));
const missing = rows.filter((r) => !fs.existsSync(new URL(r[0] + '.mp4', media)));
await Promise.all(missing.map(async (r) => { const g = await job('/sign/generations', { model: 'slg.3.md', input: { text: r[2] }, avatar: ['v2-subject-1', 'v2-subject-2', 'v2-subject-3'][+r[0].slice(1) % 3] }); fs.writeFileSync(new URL(r[0] + '.mp4', media), Buffer.from(await (await fetch(g.output.url)).arrayBuffer())); }));
console.log('made', missing.map((r) => r[0]).join(' ') || 'nothing, all clips exist');
