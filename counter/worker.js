// A Worker with no public address. It only holds the daily counters for the site.
import { DurableObject } from 'cloudflare:workers';
import { Count } from '../server/count.js';
export class Counter extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.count = new Count(ctx.storage); }
  async tidy() { if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 172_800_000); }
  async take(...a) { await this.tidy(); return this.count.take(...a); }
  async give(...a) { return this.count.give(...a); }
  async once(id) { await this.tidy(); return this.count.once(id); }
  async alarm() { await this.ctx.storage.deleteAll(); }
}
export default { fetch: () => new Response(null, { status: 404 }) };
