// Cuts the sound of a room into sentences. No browser parts here, so it can be tested with plain arrays.
export class Sentences {
  constructor(rate, onSentence, onLevel = () => {}) { Object.assign(this, { rate, onSentence, onLevel, floor: 0.004, pre: [], cur: null, quiet: 0, hot: 0, t: 0 }); }
  push(piece) {
    const sec = piece.length / this.rate; let e = 0; for (const v of piece) e += v * v; const loud = Math.sqrt(e / piece.length), gate = Math.min(0.05, this.floor * 2.6 + 0.004), voice = loud > gate;
    if (!this.cur) this.floor += (Math.min(loud, 0.03) - this.floor) * (loud < this.floor ? 0.25 : 0.02);
    this.onLevel(Math.min(1, loud / (gate * 4)), Boolean(this.cur));
    if (!this.cur) {
      this.pre.push(piece); while (this.pre.length * sec > 0.45) this.pre.shift(); this.hot = voice ? this.hot + sec : 0;
      if (this.hot >= 0.1) { this.cur = [...this.pre]; this.t = this.hot; this.quiet = 0; this.pre = []; this.hot = 0; } return;
    }
    this.cur.push(piece); if (voice) { this.t += sec; this.quiet = 0; } else this.quiet += sec;
    if (this.quiet >= 0.8 || this.cur.length * sec >= 13) this.flush();
  }
  flush() { const c = this.cur; this.cur = null; this.quiet = 0; if (c && this.t >= 0.28) { const all = new Float32Array(c.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of c) { all.set(p, i); i += p.length; } this.onSentence(all); } this.t = 0; }
}
/** 16-bit mono WAV at 16 kHz: small, and every speech model reads it. */
export function wav(x, rate, to = 16000) {
  const k = rate / to, n = Math.floor(x.length / k), v = new DataView(new ArrayBuffer(44 + n * 2)), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, to, true); v.setUint32(28, to * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const a = Math.floor(i * k), b = Math.max(a + 1, Math.floor((i + 1) * k)); let m = 0; for (let j = a; j < b; j++) m += x[j]; v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, m / (b - a))) * 32767, true); }
  return new Blob([v.buffer], { type: 'audio/wav' });
}
