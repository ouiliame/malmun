import { controls } from './index';
import { toward } from './pads';
/** Lets the pad work any screen made of ordinary buttons: the cross goes to the nearest one that way, A presses it, B leaves. Sliders move with left and right. */
export function walkButtons(root: () => HTMLElement | null, leave?: () => void, layer?: string): () => void {
  const list = () => [...(root()?.querySelectorAll<HTMLElement>('button, input, select, [tabindex="0"], a[href]') ?? [])].filter(e => !(e as HTMLButtonElement).disabled && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'), mid = (e: HTMLElement) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const go = (dx: number, dy: number) => {
    const all = list(), i = all.findIndex(e => e === document.activeElement); if (i < 0) { (all.find(e => e.hasAttribute('autofocus') || e.classList.contains('go')) ?? all[0])?.focus(); return; } const e = all[i] as HTMLInputElement;
    if (dx && e.type === 'range') { if (dx > 0) e.stepUp(); else e.stepDown(); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); controls.rumble(0, 0.12, 25); return; }
    // Up and down in a list stay in it, and go round: "save and leave" is one step up from the top.
    const nav = dy ? e.closest('nav') : null, own = nav ? all.filter(x => nav.contains(x)) : []; if (own.length > 1) { own[(own.indexOf(e) + dy + own.length) % own.length].focus(); controls.rumble(0, 0.12, 25); return; }
    const n = toward(mid(e), all.map(mid), dx, dy, i); if (n < 0) return; all[n].focus(); all[n].scrollIntoView({ block: 'nearest', behavior: 'smooth' }); controls.rumble(0, 0.12, 25);
  };
  const off = [controls.on('left', d => d && go(-1, 0), layer), controls.on('right', d => d && go(1, 0), layer), controls.on('up', d => d && go(0, -1), layer), controls.on('down', d => d && go(0, 1), layer), controls.on('act', d => { const e = document.activeElement as HTMLElement | null; if (d && e && list().includes(e)) e.click(); }, layer), ...(leave ? [controls.on('back', d => d && leave(), layer)] : [])];
  return () => off.forEach(f => f());
}
