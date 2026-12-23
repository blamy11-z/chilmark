// Signing clips with a transparent background, for the site. node bench/cutout.mjs id=avatar[:file name] ...
import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { job } from './api.mjs';
const rows = Object.fromEntries(fs.readFileSync(new URL('./cases.tsv', import.meta.url), 'utf8').trim().split(/\r?\n/).slice(1).map((l) => l.split('\t')).map((r) => [r[0], r[2]]));
await Promise.all(process.argv.slice(2).map(async (a) => {
  const [id, rest] = a.split('='), [who, name = id] = rest.split(':'), out = `../media/cut/${name}`;
  const g = await job('/sign/generations', { model: 'slg.3.md', input: { text: rows[id] }, avatar: `v2-subject-${who}`, background: 'transparent' });
  fs.writeFileSync(out + '.mov', Buffer.from(await (await fetch(g.output.url)).arrayBuffer()));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', out + '.mov', '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '30', '-an', '-row-mt', '1', out + '.webm']);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(g.output.duration_sec * 0.45), '-i', out + '.mov', '-frames:v', '1', out + '.png']);
  console.log(id, rows[id], g.output.duration_sec + 's', Math.round(fs.statSync(out + '.webm').size / 1024) + ' KB');
}));
