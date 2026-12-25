import { make, note } from './make';
/** Works the samples out beside the game, so a new sound never costs a frame. */
export type Order = { id: string; make: string } | { id: string; voice: Parameters<typeof note>[0]; hz: number; dur: number; bend?: number };
const port = self as unknown as { onmessage: (e: MessageEvent<Order>) => void; postMessage(m: unknown, t: Transferable[]): void };
port.onmessage = e => { const o = e.data, a = 'make' in o ? make(o.make) : note(o.voice, o.hz, o.dur, o.bend); port.postMessage({ id: o.id, a }, [a.buffer as ArrayBuffer]); };
