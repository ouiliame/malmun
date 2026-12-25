import type { Bus, EventMap, EventName } from './contracts/events';
export class EventBus implements Bus {
  private subs = new Map<string, Set<(d: never) => void>>(); private queue: { name: string; data: unknown }[] = []; private busy = false;
  emit<K extends EventName>(name: K, data: EventMap[K]): void { this.queue.push({ name, data }); }
  on<K extends EventName>(name: K, fn: (d: EventMap[K]) => void): () => void {
    let s = this.subs.get(name); if (!s) this.subs.set(name, (s = new Set())); s.add(fn as (d: never) => void); return () => void s.delete(fn as (d: never) => void);
  }
  /** Deliver everything queued, including what handlers add. The core calls this; modules don't. */
  flush(): void {
    if (this.busy) return; this.busy = true;
    try { for (let n = 0; this.queue.length; n++) { if (n > 20000) { const q = this.queue[0].name; this.queue = []; throw new Error(`Event loop without end near '${q}'`); } const e = this.queue.shift()!; for (const f of [...(this.subs.get(e.name) ?? [])]) f(e.data as never); } }
    finally { this.busy = false; }
  }
}
