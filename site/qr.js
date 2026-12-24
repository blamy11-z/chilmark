// A QR code drawn in the browser, so the lines inside it pass no server on their way to the phone.
// Byte mode, error correction L, versions 1 to 25 (1273 bytes). Checked against OpenCV's reader, see core/qr.test.js.
const EC = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26], BLOCKS = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12], TOP = 25;
const aligns = (v) => (v < 2 ? 0 : Math.floor(v / 7) + 2), rawBits = (v) => { const n = aligns(v); return (16 * v + 128) * v + 64 - (n ? (25 * n - 10) * n - 55 : 0) - (v > 6 ? 36 : 0); }, room = (v) => Math.floor(rawBits(v) / 8) - EC[v] * BLOCKS[v];
const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) z = ((z << 1) ^ ((z >>> 7) * 0x11d)) ^ (((y >>> i) & 1) * x); return z; };
const divisor = (n) => { const d = Array(n).fill(0); d[n - 1] = 1; for (let i = 0, root = 1; i < n; i++, root = mul(root, 2)) for (let j = 0; j < n; j++) d[j] = mul(d[j], root) ^ (j + 1 < n ? d[j + 1] : 0); return d; };
const remainder = (data, div) => { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; };
const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => (x * y) % 2 + (x * y) % 3, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2];

/** The data bytes with their error correction, block by block and then interleaved, as the standard wants them. */
function codewords(bytes, v) {
  const bits = [], put = (n, len) => { for (let i = len - 1; i >= 0; i--) bits.push((n >>> i) & 1); }; put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  put(0, Math.min(4, room(v) * 8 - bits.length)); put(0, (8 - bits.length % 8) % 8); const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let p = 0xec; data.length < room(v); p ^= 0xec ^ 0x11) data.push(p);
  const all = Math.floor(rawBits(v) / 8), few = BLOCKS[v] - all % BLOCKS[v], short = Math.floor(all / BLOCKS[v]) - EC[v], div = divisor(EC[v]), blocks = []; let k = 0;
  for (let i = 0; i < BLOCKS[v]; i++) { const d = data.slice(k, k += short + (i < few ? 0 : 1)); blocks.push([d, remainder(d, div)]); }
  const out = []; for (let i = 0; i <= short; i++) for (const [d] of blocks) if (i < d.length) out.push(d[i]); for (let i = 0; i < EC[v]; i++) for (const [, e] of blocks) out.push(e[i]); return out;
}

/** Rows of true and false for a text, or null when it is too long. */
export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)]; let v = 1; while (v <= TOP && 4 + (v < 10 ? 8 : 16) + bytes.length * 8 > room(v) * 8) v++; if (v > TOP) return null;
  const size = 17 + 4 * v, m = Array.from({ length: size }, () => Array(size).fill(false)), fixed = m.map((r) => [...r]), set = (x, y, on) => { m[y][x] = Boolean(on); fixed[y][x] = true; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy)); if (x >= 0 && y >= 0 && x < size && y < size) set(x, y, d !== 2 && d !== 4); }
  const n = aligns(v), step = n > 1 ? Math.ceil((size - 13) / (n * 2 - 2)) * 2 : 0, at = [6, ...Array.from({ length: Math.max(0, n - 1) }, (_, i) => size - 7 - (n - 2 - i) * step)]; if (n) at.forEach((cx, i) => at.forEach((cy, j) => { if ((!i && !j) || (!i && j === n - 1) || (i === n - 1 && !j)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  const format = (mask) => { const data = 8 | mask; let r = data; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((data << 10) | r) ^ 0x5412, bit = (i) => (b >>> i) & 1; for (let i = 0; i < 6; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i)); for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i)); set(8, size - 8, true); };
  format(0); if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const a = size - 11 + i % 3, c = Math.floor(i / 3); set(a, c, (b >>> i) & 1); set(c, a, (b >>> i) & 1); } }
  const data = codewords(bytes, v); let i = 0; for (let right = size - 1; right > 0; right -= 2) { if (right === 6) right = 5; for (let k = 0; k < size; k++) for (let j = 0; j < 2; j++) { const x = right - j, y = (right + 1) & 2 ? k : size - 1 - k; if (!fixed[y][x] && i < data.length * 8) { m[y][x] = Boolean((data[i >> 3] >>> (7 - (i & 7))) & 1); i++; } } }
  const flip = (k) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASKS[k](x, y) === 0) m[y][x] = !m[y][x]; };
  /** How hard a pattern is to read: long runs, solid squares, shapes that look like a corner mark, too much of one colour. */
  const cost = () => { const rows = m.map((r) => r.map(Number).join('')), lines = [...rows, ...rows.map((_, x) => rows.map((r) => r[x]).join(''))]; let c = 0, dark = 0; for (const l of lines) { for (const run of l.match(/0{5,}|1{5,}/g) || []) c += run.length - 2; c += 40 * ((l.match(/(?=00001011101)/g) || []).length + (l.match(/(?=10111010000)/g) || []).length); } for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { dark += m[y][x]; if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) c += 3; } return c + 10 * Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)); };
  let best = 0, low = Infinity; for (let k = 0; k < 8; k++) { flip(k); format(k); const c = cost(); if (c < low) { low = c; best = k; } flip(k); } flip(best); format(best); return m;
}

/** The lines as part of an address. What stands after # is never sent to a server. */
export const pack = (lines) => btoa(String.fromCharCode(...new TextEncoder().encode(lines.join('\n')))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unpack = (s) => { try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))).split('\n'); } catch { return []; } };
