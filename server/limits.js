// How much one day and one visitor may use. The numbers keep the whole judging period inside the free credit.
export const DAY = { read: 22, sign: 50, speak: 120, hear: 180 };
export const VISITOR = { read: 8, sign: 8, speak: 25, hear: 70 };
export const MAX = { lines: 8, line: 160, heard: 400, speak: 260, audio: 720_000, sdp: 20_000 };
const day = (now) => new Date(now).toISOString().slice(0, 10);

/** A visitor is a hash that changes every day. The address itself is never stored. */
export async function visitor(ip, salt, now) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}|${day(now)}|${ip}`));
  return [...new Uint8Array(b)].slice(0, 9).map((x) => x.toString(16).padStart(2, '0')).join('');
}
/** Counts one use, or says which limit is reached. A counter that cannot be read or written closes the door: money comes first. */
export async function take(kv, kind, who, now, io) {
  const keys = [[`day:${day(now)}:${kind}`, DAY[kind], 'day'], [`one:${day(now)}:${kind}:${who}`, VISITOR[kind], 'visitor']], seen = [];
  try { for (const [k, max, name] of keys) { const n = Number(await kv.get(k)) || 0; if (n >= max) return { ok: false, limit: name }; seen.push([k, n]); }
    // the store takes one write a second per key, so a busy second gets a second try
    const put = ([k, n]) => kv.put(k, String(n + 1), { expirationTtl: 172800 }), save = Promise.all(seen.map((s) => put(s).catch(() => io.sleep(1200).then(() => put(s)))));
    if (kind === 'hear') io.later(save.catch(() => {})); else await save; return { ok: true }; } catch { return { ok: false, limit: 'counter' }; }
}
