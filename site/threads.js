// The threads between what was signed and what was said. The title page and the app draw them with the same hand.
/* threads. One that arrives runs from word to word. One that does not frays and stops: the word at its end never got a partner */
const WHITE = "238,241,234", LOST = "255,138,76", rnd = (i) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5; return x - Math.floor(x); };
export function weaver(host) {
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, c = host.querySelector("canvas"), g = c.getContext("2d"); let list = [], raf = 0, t0 = 0, W = 0, H = 0, z = 1, R, hot = null, n = 0;
  const draw = (now) => {
    const t = calm ? 1e6 : now - t0; g.clearRect(0, 0, W, H); let live = false;
    for (const h of list) {
      let p = Math.max(0, Math.min(1, (t - h.st) / 900)); if (p < 1) live = true; if (!p) continue; p = 1 - (1 - p) ** 3;
      const N = 30, m = hot ? (h.key.split(" ").includes(hot) ? 1.25 : 0.16) : 1; let px = h.x0, py = h.y0;
      for (let i = 1; i <= N * p; i++) {
        const u = i / N, v = h.past ? Math.max(0, (h.x0 + (h.x1 - h.x0) * u - h.past) / (h.x1 - h.past)) : u, e = v * v * (3 - 2 * v), x = h.x0 + (h.x1 - h.x0) * (h.flat ? u : e), y = h.y0 + (h.y1 - h.y0) * (h.flat ? e : u);
        g.strokeStyle = `rgba(${h.col},${Math.min(1, m * (h.fade ? h.o * 1.1 * (1 - u) ** 1.1 : h.o * (0.42 + 0.58 * (Math.abs(u - 0.5) * 2) ** 1.3)))})`; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); px = x; py = y;
      }
    }
    if (live) raf = requestAnimationFrame(draw);
  }, paint = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
  return {
    /** Measure the host again and forget the old threads. */
    size() { const d = Math.min(devicePixelRatio || 1, 2); R = host.getBoundingClientRect(); z = R.width / host.offsetWidth || 1; W = host.offsetWidth; H = host.offsetHeight; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); g.lineWidth = 1; list = []; n = 0; },
    box(el) { const r = el.getBoundingClientRect(); return { l: (r.left - R.left) / z, r: (r.right - R.left) / z, t: (r.top - R.top) / z, b: (r.bottom - R.top) / z }; },
    /** A bundle between two edges, each given as [from, to]. fade: it never arrives. flat: it runs sideways, and straight until past. */
    add(a, b, y0, y1, key, o = {}) {
      const count = Math.max(4, Math.round(Math.max(Math.abs(a[1] - a[0]), Math.abs(b[1] - b[0])) / (o.gap || (W < 700 ? 6 : 8))));
      for (let i = 0; i < count; i++, n++) { const u = 0.03 + (i / (count - 1)) * 0.94, w = o.fade ? (rnd(n) - 0.5) * o.fade : 0, s = o.fade ? 0.52 + rnd(n + 3) * 0.48 : 1, p = a[0] + (a[1] - a[0]) * u, q = b[0] + (b[1] - b[0]) * u + w, end = y0 + (y1 - y0) * s;
        list.push({ ...(o.flat ? { x0: y0, x1: end, y0: p, y1: q, flat: true, past: o.past < end - 8 ? o.past : 0 } : { x0: p, x1: q, y0, y1: end }), key, fade: !!o.fade, col: o.lost ? LOST : WHITE, st: (o.at || 0) + rnd(n + 7) * 130, o: (0.34 + rnd(n + 1) * 0.5) * (o.dim || 1) }); }
    },
    start(delay = 0) { t0 = performance.now() + (calm ? 0 : delay); paint(); }, paint, hot(k) { hot = k; paint(); }, keys: (k) => list.filter((h) => h.key.split(" ").includes(k)).flatMap((h) => h.key.split(" ")),
  };
}
