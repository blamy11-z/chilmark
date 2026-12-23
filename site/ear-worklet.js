// Hands the microphone over in pieces of about 40 ms.
registerProcessor('ear', class extends AudioWorkletProcessor {
  constructor() { super(); this.n = Math.round(sampleRate * 0.04); this.b = new Float32Array(this.n); this.i = 0; }
  process([input]) { const x = input[0]; if (x) for (const v of x) { this.b[this.i++] = v; if (this.i === this.n) { this.port.postMessage(this.b.slice()); this.i = 0; } } return true; }
});
