import { handle } from '../../server/handle.js';
export const onRequest = (c) => handle(c.request, c.env, { now: Date.now, fetch: (...a) => fetch(...a), sleep: (ms) => new Promise((r) => setTimeout(r, ms)), later: (p) => c.waitUntil(p) });
