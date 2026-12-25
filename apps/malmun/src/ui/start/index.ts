import type { Beginning } from '../../core';
import { controls } from '../../input';
import { walkButtons } from '../../input/focus';
import morning from '../../kid/look/first.webp';
import '../paper.css';
import './start.css';

export type Start = { kind: 'arrive' } | { kind: 'child'; beginning: Beginning; again: boolean; say(text: string, part: number): void; lift(): void };
/** The first screen: 다섯 살. The town on its morning, a name, one button. Everything can be done with A. */
export function chooseStart(root: HTMLElement, saved: string | null): Promise<Start> {
  return new Promise(done => {
    const el = document.createElement('main'); el.className = 'start'; el.innerHTML = `<img src="${morning}" alt="A child asleep under a patchwork quilt, and a yellow dog waiting on the bed"><button class="start-more" type="button">Arrive<small>Step off the train as a grown-up instead</small></button><div class="start-in"><h1 lang="ko">다섯 살</h1><p><span>You are five. It is a Tuesday morning in Yunpo, and somebody in the kitchen is calling your name.</span></p><div class="start-who"><label><span lang="ko">이름</span><input lang="ko" maxlength="4" value="하루" aria-label="Your given name, in Korean" autocomplete="off" spellcheck="false"></label><button type="button" data-sex="m" aria-pressed="true" lang="ko">남자아이</button><button type="button" data-sex="f" aria-pressed="false" lang="ko">여자아이</button></div><div class="start-go">${saved ? `<button class="go" data-on type="button" lang="ko">이어서 하기<small lang="en">Go on: ${saved}</small></button><button class="go" style="background:var(--paper);color:var(--ink)" type="button" lang="ko">처음부터<small lang="en">Start again</small></button>` : '<button class="go" type="button" lang="ko">일어나기<small lang="en">Wake up</small></button>'}</div><p class="start-ages"><span>Five and six are here to live in. Eight, eleven, fifteen and twenty are still to be made.</span></p><div class="start-load" role="status"><span></span><i></i></div></div>`; root.append(el);
    let sex: 'f' | 'm' = 'm'; const name = el.querySelector('input')!; for (const b of el.querySelectorAll<HTMLElement>('[data-sex]')) b.onclick = () => { sex = b.dataset.sex as 'f' | 'm'; for (const c of el.querySelectorAll('[data-sex]')) c.setAttribute('aria-pressed', String(c === b)); };
    controls.hold('start'); const off = walkButtons(() => el, undefined, 'start'); el.querySelector<HTMLElement>('.go')!.focus();
    const end = () => { off(); controls.release('start'); }; el.querySelector<HTMLElement>('.start-more')!.onclick = () => { end(); el.remove(); done({ kind: 'arrive' }); };
    const [bar, words] = [el.querySelector<HTMLElement>('.start-load i')!, el.querySelector('.start-load span')!]; for (const b of el.querySelectorAll<HTMLElement>('.go')) b.onclick = () => { if (el.classList.contains('busy')) return; end(); el.classList.add('busy'); const given = name.value.replace(/[^가-힣]/g, '') || '하루'; done({ kind: 'child', beginning: { how: 'child', name: given, sex }, again: 'on' in b.dataset, say(t, p) { words.textContent = t; bar.style.transform = `scaleX(${p})`; }, lift() { el.classList.add('lift'); setTimeout(() => el.remove(), 1000); } }); };
  });
}
