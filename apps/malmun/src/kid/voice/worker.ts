import { work, type Order } from './work';
/** Works sounds and speech out beside the game, so nobody's sentence costs a frame. */
const port = self as unknown as { onmessage: (e: MessageEvent<Order>) => void; postMessage(m: unknown, t: Transferable[]): void };
port.onmessage = e => { const m = work(e.data); port.postMessage(m, [m.sound.buffer as ArrayBuffer]); };
