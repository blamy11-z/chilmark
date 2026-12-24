// How much one day and one visitor may use. The numbers keep the whole judging period inside the free credit.
// after: words after a pause, held against a line that was just ticked. No sound goes with them, so they do not use up the bits of speech.
// They count once for each line, because each line is one question to the model. The day ends at midnight UTC.
export const DAY = { read: 22, sign: 50, speak: 120, hear: 150, after: 150 };
export const VISITOR = { read: 8, sign: 8, speak: 25, hear: 60, after: 60 };
export const SECONDS = 14, MAX = { lines: 8, line: 160, heard: 400, audio: 44 + SECONDS * 32_000, sdp: 20_000 };   // sound: 16-bit mono WAV at 16 kHz
const day = (now) => new Date(now).toISOString().slice(0, 10), room = (env, now) => env.COUNT.get(env.COUNT.idFromName(day(now)));

/** One home or phone gets a whole /64 of IPv6 addresses, so the first four groups are the visitor. IPv4 stays whole. */
export function network(ip) {
  if (!ip.includes(':')) return ip; const v4 = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i); if (v4) return v4[1];
  const [a, b] = ip.toLowerCase().split('%')[0].split('::'), left = a ? a.split(':') : [], right = b ? b.split(':') : [], all = b === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return all.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}
/** A visitor is a hash that changes every day. The address itself is never stored. */
export async function visitor(ip, salt, now) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}|${day(now)}|${network(ip)}`));
  return [...new Uint8Array(b)].slice(0, 9).map((x) => x.toString(16).padStart(2, '0')).join('');
}
/** Counts one use before anything is spent. A counter that does not answer closes the door: money comes first. */
export async function take(env, kind, who, now, n = 1) {
  try { const limit = await room(env, now).take(kind, who, DAY[kind], VISITOR[kind], n); return limit ? { ok: false, limit } : { ok: true }; } catch { return { ok: false, limit: 'counter' }; }
}
/** Gives one use back. Only for failures that nobody outside can cause on purpose. */
export const give = (env, kind, who, now) => room(env, now).give(kind, who);
/** A camera pass opens one call. The day comes from the pass itself, so midnight does not give a second try. */
export const once = (env, id, until) => room(env, until).once(id);
