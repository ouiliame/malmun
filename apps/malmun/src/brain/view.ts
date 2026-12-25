import { kidView } from '../kid/contract';
import type { Ask, Reply } from './contract';
import './contract';
import { prompt, readReply } from './prompt';

interface Asked { text: string; truncated: boolean }
type Sample = (input: string, o: { modelTier: 'default'; signal: AbortSignal; onText(t: { text: string }): void }) => Promise<Asked>;
const host = (window as unknown as { claude?: { use?(n: string): Promise<unknown> } }).claude;

/** Connects to the model beside the page, if the page came from server/index.ts, which says so in a meta tag. From anywhere else nothing is asked and the written lines speak. */
export default kidView({ id: 'brain', setup(v) {
  // In the menu: whose words these are, and a switch back to the written ones.
  const row = (): string => { const b = v.sim.service('brain'), n = b.voice(); return `<span><b lang="ko">사람들의 말</b><small lang="en">People’s words: ${n.en}</small></span>${b.thinker ? '<i class="pm-switch"></i>' : `<span lang="ko">${n.text}</span>`}`; };
  const put = (): void => { const set = v.ui.querySelector('.pm-set'); if (!set || set.querySelector('[data-brain]')) return; const b = v.sim.service('brain'), el = document.createElement('button'); el.type = 'button'; el.className = 'pm-row'; el.dataset.brain = ''; const draw = () => { el.innerHTML = row(); if (b.thinker) { el.setAttribute('role', 'switch'); el.setAttribute('aria-checked', String(!b.off)); } }; draw(); el.onclick = () => { if (b.thinker) { b.off = !b.off; draw(); } }; set.insertBefore(el, set.children[1] ?? null); };
  new MutationObserver(put).observe(v.ui, { childList: true, subtree: true });
  const at = document.querySelector<HTMLMetaElement>('meta[name=brain]')?.content; const brain = v.sim.service('brain'); let up = false, slow = 0;
  // Published as an artifact there is no machine behind the page: Claude answers, with the viewer's leave and on the viewer's own account. Without it the written lines speak.
  if (!at) {
    if (!host?.use) return;
    void host.use('sample').then(x => {
      const sample = x as Sample | null; if (!sample) return; let gone = false, busy = false;
      brain.thinker = { name: 'Claude', ready: () => !gone && !busy && performance.now() > slow, async think(a) {
        if (a.after) return null; /* Small talk nobody asked for is not worth somebody's allowance. */ const p = prompt(a), stop = new AbortController(), late = setTimeout(() => stop.abort(), 12_000); busy = true;
        try {
          return await new Promise<Reply | null>((done, no) => {
            // A finished first line is spoken while the rest is still on its way.
            sample(`${p.system}\n\n이제 아래 장면을 쓴다. [쓰는 꼴]의 줄만 쓰고 다른 말, 설명, 따옴표, 마크다운은 쓰지 않는다. do와 이름은 적힌 그대로 쓴다. "~해 줄까?", "~해 줄게", "~하러 가자"는 그 일을 do로 고를 때만 쓴다. 이야기를 더 듣고 싶으면 "그래서 어떻게 됐어?"처럼 묻는다. ko는 서른다섯 글자를 넘기지 않는다.\n\n${p.user}`, { modelTier: 'default', signal: stop.signal, onText: ({ text }) => { if (text.startsWith('아이 |') && /\n뜻 \| .+[.!?]$/.test(text)) done(readReply(text.trim())); } }).then(r => done(r.truncated ? null : readReply(r.text.trim())), no);
          });
        } catch (e) { const c = (e as { code?: string })?.code; if (c === 'not_granted') gone = true; else slow = performance.now() + (c === 'rate_limited' ? 120_000 : 6000); return null; } finally { clearTimeout(late); busy = false; }
      } };
    }, () => null);
    return;
  }
  const look = async (): Promise<void> => { const s = await fetch(`${at}status`).then(r => r.json() as Promise<{ ready: boolean; name: string | null; why: string }>, () => null); up = !!s?.ready; if (up && s?.name) brain.thinker = { name: s.name, ready: () => up && performance.now() > slow, think, warm: a => void fetch(`${at}warm`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(a) }).catch(() => null) }; setTimeout(() => void look(), up ? 30_000 : s && s.why === 'waking up' ? 1500 : 60_000); };
  async function think(a: Ask, within: number): Promise<Reply | null> {
    try { const r = await fetch(`${at}think`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(a), signal: AbortSignal.timeout(within) }); return r.ok ? await r.json() as Reply | null : null; } catch { slow = performance.now() + 4000; return null; } // One late answer, and the written lines take over for a moment.
  }
  void look();
} });
