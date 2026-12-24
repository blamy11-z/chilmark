// The counting itself. One instance per day, one change at a time, so a burst of requests cannot slip past a limit.
export class Count {
  constructor(storage) { this.storage = storage; this.last = Promise.resolve(); }
  /** Runs changes one after another, whatever the storage does. */
  line(work) { const run = this.last.then(work); this.last = run.catch(() => {}); return run; }
  /** Takes one use, or n of them at once. Gives back '' or the name of the limit that is reached. Nothing is counted when it is refused. */
  take(kind, who, dayMax, oneMax, n = 1) {
    return this.line(async () => {
      const d = `day:${kind}`, o = `one:${kind}:${who}`, day = (await this.storage.get(d)) || 0, one = (await this.storage.get(o)) || 0;
      if (day >= dayMax) return 'day'; if (one >= oneMax) return 'visitor'; await this.storage.put({ [d]: day + n, [o]: one + n }); return '';
    });
  }
  give(kind, who) { return this.line(async () => { const o = {}; for (const k of [`day:${kind}`, `one:${kind}:${who}`]) o[k] = Math.max(0, ((await this.storage.get(k)) || 0) - 1); await this.storage.put(o); }); }
  /** True the first time an id is seen, false after that. */
  once(id) { return this.line(async () => { if (await this.storage.get(`pass:${id}`)) return false; await this.storage.put({ [`pass:${id}`]: 1 }); return true; }); }
}
