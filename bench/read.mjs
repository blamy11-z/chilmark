// Makes the signing and the voices once, then reads them back. Every raw answer is cached in results/readings/.
// node bench/read.mjs sign <iris model> | voice <asr.1 | asr.1+hint | whisper>
import fs from 'node:fs';
import { call, job } from './api.mjs';
export const HINTS = { clinic: 'A medical appointment. Symptoms, medicines, doses, allergies, surgery.', court: 'A court hearing. A witness answers questions.', work: 'A meeting at work.', school: 'A meeting between a parent and a teacher.' };
const [what, reader] = process.argv.slice(2);
const root = new URL('..', import.meta.url), media = new URL('../../media/raw/', import.meta.url);
const [head, ...rows] = fs.readFileSync(new URL('bench/cases.tsv', root), 'utf8').trim().split(/\r?\n/).map((l) => l.split('\t'));
const cases = rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
fs.mkdirSync(new URL('results/readings/', root), { recursive: true });
const file = new URL(`results/readings/${what}-${reader.replace('+', '-')}.json`, root);
const done = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
const jobs = (what === 'sign' ? cases.map((c) => ({ key: c.id, setting: c.setting, text: c.signed, i: +c.id.slice(1) }))
  : cases.flatMap((c) => ['faithful', 'wrong'].map((k) => ({ key: `${c.id}-${k}`, setting: c.setting, text: c[k], i: +c.id.slice(1) })))).filter((j) => !done[j.key]);
let failed = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let j; (j = jobs.shift());) try {
    const f = new URL(`${j.key}.${what === 'sign' ? 'mp4' : 'mp3'}`, media);
    if (!fs.existsSync(f)) {
      if (what === 'sign') {
        const g = await job('/sign/generations', { model: 'slg.3.md', input: { text: j.text }, avatar: ['v2-subject-1', 'v2-subject-2', 'v2-subject-3'][j.i % 3] });
        fs.writeFileSync(f, Buffer.from(await (await fetch(g.output.url)).arrayBuffer()));
      } else fs.writeFileSync(f, await call('/audio/speech', { input: j.text, voice: j.i % 2 ? 'default-female' : 'default-male' }, true));
    }
    const data = fs.readFileSync(f).toString('base64'); let r;
    if (what === 'sign') r = await job('/sign/translations', { model: reader, input: { data, mime_type: 'video/mp4' } });
    else if (reader === 'whisper') r = await (await fetch('http://127.0.0.1:8791/', { method: 'POST', body: JSON.stringify({ model: '@cf/openai/whisper-large-v3-turbo', audio: data }) })).json();
    else r = await job('/audio/transcriptions', { model: 'asr.1', input: { data, mime_type: 'audio/mpeg' }, ...(reader.endsWith('hint') ? { hint: HINTS[j.setting] } : {}) });
    if (r.error) throw new Error(r.error);
    done[j.key] = { said: j.text, read: (r.text || '').trim(), ms: r.ms, usage: r.usage };
    fs.writeFileSync(file, JSON.stringify(Object.fromEntries(Object.entries(done).sort()), null, 1));
  } catch (e) { failed++; console.log(j.key, String(e).slice(0, 200)); }
}));
console.log(what, reader, 'read', Object.keys(done).length, 'left', jobs.length, 'failed', failed);
