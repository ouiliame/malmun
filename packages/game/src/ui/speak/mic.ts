/** The child's own voice, where the browser can turn it into words. Asked for once, and it says where the sound goes. */
interface Rec { lang: string; interimResults: boolean; continuous: boolean; processLocally?: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }
type Maker = (new () => Rec) & { available?(o: { langs: string[]; processLocally: boolean }): Promise<string> };
const Make = ((window as never as Record<string, unknown>).SpeechRecognition ?? (window as never as Record<string, unknown>).webkitSpeechRecognition) as Maker | undefined;
const KEY = 'growing-up/voice';
export const mic = {
  /** An artifact's frame gives no microphone, and a page shared with strangers (data-shared) does without it until it has been tried. */ can: !!Make && !(typeof document !== 'undefined' && 'shared' in document.documentElement.dataset) && !(window as { claude?: { use?: unknown } }).claude?.use, here: false, on: false, rec: null as Rec | null,
  allowed: () => { try { return localStorage.getItem(KEY) === 'yes'; } catch { return false; } }, allow() { try { localStorage.setItem(KEY, 'yes'); } catch { /* Asked again next time. */ } },
  /** True when this browser can do it without sending anything away. */
  async local(): Promise<boolean> { try { this.here = (await Make?.available?.({ langs: ['ko-KR'], processLocally: true })) === 'available'; } catch { this.here = false; } return this.here; },
  start(hear: (text: string, done: boolean) => void, ended: (error?: string) => void): void {
    if (!Make || this.rec) return; const r = (this.rec = new Make()); r.lang = 'ko-KR'; r.interimResults = true; r.continuous = false; if (this.here) r.processLocally = true; let wrong: string | undefined;
    r.onresult = e => { const l = Array.from(e.results); hear(l.map(x => x[0].transcript).join(' ').trim(), l.every(x => x.isFinal)); }; r.onerror = e => { wrong = e.error; }; r.onend = () => { if (this.rec === r) this.rec = null; ended(wrong); }; try { r.start(); } catch { this.rec = null; ended('not-allowed'); }
  },
  stop(): void { this.rec?.stop(); }, drop(): void { const r = this.rec; this.rec = null; r?.abort(); },
};
