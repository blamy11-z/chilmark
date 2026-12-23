// Prints how many readings are in and which ones are not word for word.
import fs from 'node:fs';
const dir = new URL('../results/readings/', import.meta.url), n = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '');
for (const f of fs.readdirSync(dir)) {
  const v = Object.entries(JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'))), ms = v.map(([, x]) => x.ms).sort((a, b) => a - b);
  const off = v.filter(([, x]) => n(x.said) !== n(x.read));
  console.log('==', f, v.length, 'read,', off.length, 'not word for word, median', ms[ms.length >> 1], 'ms');
  if (process.argv.includes('-v')) for (const [k, x] of off) console.log('  ', k, '|', x.said, '|', x.read);
}
