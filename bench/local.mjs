// Asks the local benchmark server. The secret is made once, on this computer, and is not in git.
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
const file = new URL('./runner/.dev.vars', import.meta.url);
if (!fs.existsSync(file)) fs.writeFileSync(file, `BENCH_SECRET=${randomBytes(24).toString('hex')}\n`);
const secret = fs.readFileSync(file, 'utf8').match(/^BENCH_SECRET=(\S+)/m)[1];
export const ask = (body, ms = 45000) => fetch('http://127.0.0.1:8791/', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-bench-secret': secret }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) }).then((r) => r.json());
