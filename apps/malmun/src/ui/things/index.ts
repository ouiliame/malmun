import { bare, dist, PLAYER, type Action, type Item, type LocalText, type PersonId, type PlaceId, type View } from '../../core';
import './things.css';

type Kid = Node | string | false | null | undefined;
const h = (tag: string, at: Record<string, unknown> = {}, ...kids: Kid[]): HTMLElement => { const e = document.createElement(tag); for (const [k, v] of Object.entries(at)) if (k.startsWith('on')) (e as unknown as Record<string, unknown>)[k] = v; else if (v !== undefined && v !== false) e.setAttribute(k, String(v)); e.append(...kids.filter((k): k is Node | string => !!k || k === '')); return e; };
/** What you own, laid out on a cloth: the bag you carry, the cupboard at home, the stove and what could be made on it. */
const view: View = { id: 'things', setup(v) {
  const { sim, ui } = v, ko = sim.plan.lang === 'ko', lang = sim.plan.lang, lore = sim.service('lore'), root = h('div', { class: 'th', 'data-city': sim.city }); ui.append(root);
  let sheet: HTMLElement | null = null, mode: { kind: 'bag' } | { kind: 'store'; furniture: string; place: PlaceId; name: LocalText } | { kind: 'cook'; furniture: string; place: PlaceId; recipe: string | null } = { kind: 'bag' }, back: HTMLElement | null = null;
  const L = (k: string, f: string, en: string): LocalText => ({ text: ko ? k : f, en }), full = () => sim.settings.help === 'full', two = (t: LocalText): Kid[] => [h('span', { lang, title: sim.settings.help === 'hint' ? t.en : undefined }, t.text), full() && h('small', {}, t.en)], button = (t: LocalText, fn: () => void, cls = '', off = false) => { const b = h('button', { type: 'button', class: cls, onclick: fn }, ...two(t)) as HTMLButtonElement; b.disabled = off; return b; };
  const ofType = (i: Item) => sim.itemTypes.get(i.type)!, mine = () => sim.carried(PLAYER), kept = (place: PlaceId) => [...sim.items.values()].filter(i => i.at.in === 'place' && i.at.id === place && (i.owner === PLAYER || i.owner === null));
  const family = (i: Item) => { const c = ofType(i).concept.split('.')[0]; return c === 'food' || c === 'drink' ? c : /^wear/.test(i.type) || ofType(i).tags.includes('clothes') ? 'wear' : 'item'; };
  /** The person beside you, if you know what to call them. */
  const beside = (): PersonId | null => { const me = sim.player; let best: PersonId | null = null, d = 2.4; for (const p of sim.people.values()) { if (p.id === PLAYER || p.died !== undefined || p.place !== me.place || Math.abs(p.pose.y - me.pose.y) > 1.2 || p.doing.act === 'gone' || p.doing.act === 'sleep') continue; const q = dist(p.pose, me.pose); if (q < d) { d = q; best = p.id; } } return best; };
  const act = (a: Action, close = false) => { const r = sim.act(PLAYER, a); if (!r.ok) sim.bus.emit('notice', { tone: 'bad', text: r.note ?? L('지금은 안 돼요.', 'Pas maintenant.', 'Not now.') }); if (close) shut(); else setTimeout(draw, 60); };

  const line = (i: Item, ...ways: Kid[]) => { const t = ofType(i), old = t.keeps ? (sim.now - i.made) / 86400 / t.keeps : 0; return h('li', { 'data-family': family(i) }, h('i', { 'aria-hidden': 'true' }), h('div', { class: 'n' }, h('b', { lang }, t.name.text), full() && h('small', {}, bare(t.name.en)), old > 0.8 && h('em', {}, ...two(old > 1 ? L('상했어요', 'gâté', 'gone off') : L('오늘까지', 'à finir aujourd’hui', 'eat it today')))), i.qty > 1 && h('span', { class: 'q' }, `×${Number.isInteger(i.qty) ? i.qty : i.qty.toFixed(1)}`), h('div', { class: 'ways' }, ...ways)); };
  const list = (l: Item[], ways: (i: Item) => Kid[], none: LocalText) => (l.length ? h('ul', {}, ...l.slice().sort((a, b) => family(a).localeCompare(family(b)) || a.made - b.made).map(i => line(i, ...ways(i)))) : h('p', { class: 'none' }, ...two(none)));

  function bag(): Kid[] {
    const who = beside(), p = who && sim.person(who), known = who ? sim.service('mind').opinion(PLAYER, who).known > 0.12 || sim.service('mind').opinion(who, PLAYER).known > 0.12 : false, name = p ? (known ? (ko ? `${p.name.given} 씨` : p.name.given) : ko ? '옆 사람' : 'la personne à côté') : '', en = p ? (known ? p.name.latin.split(' ')[ko ? 1 : 0] || p.name.given : 'the person beside you') : '';
    const ways = (i: Item): Kid[] => { const t = ofType(i), c = t.concept, eat = c.startsWith('food.') && !!t.gives, drink = c.startsWith('drink.'), pill = t.tags.includes('medicine'), wear = sim.itemTypes.get(i.type)!.id.startsWith('wear.'); return [
      (eat || drink || pill) && button(drink ? L('마시기', 'Boire', 'Drink') : L('먹기', pill ? 'Prendre' : 'Manger', pill ? 'Take' : 'Eat'), () => act({ do: 'consume', item: i.id })), wear && button(L('입기', 'Mettre', 'Put on'), () => act({ do: 'wear', item: i.id })),
      who && i.type !== 'suitcase' && button(L(`${name}에게 주기`, `Donner à ${name}`, `Give to ${en}`), () => act({ do: 'give', item: i.id, to: who, qty: 1 }, true))]; };
    return [h('header', {}, h('h2', {}, ...two(L('가방', 'Mon sac', 'Your bag'))), closer()), list(mine(), ways, L('텅 비었다.', 'Il est vide.', 'It’s empty.')), h('p', { class: 'coins' }, h('span', { lang }, sim.lang.money(sim.player.money)))];
  }
  function store(m: Extract<typeof mode, { kind: 'store' }>): Kid[] {
    const move = (i: Item, to: Item['at']) => { sim.shift(i.id, to, PLAYER); draw(); };
    return [h('header', {}, h('h2', {}, ...two(m.name)), closer()), h('div', { class: 'two' },
      h('section', {}, h('h3', {}, ...two(L('안에', 'Dedans', 'Inside'))), list(kept(m.place), i => [button(L('꺼내기', 'Prendre', 'Take'), () => move(i, { in: 'person', id: PLAYER }))], L('아무것도 없다.', 'Il n’y a rien.', 'Nothing yet.'))),
      h('section', {}, h('h3', {}, ...two(L('가방', 'Mon sac', 'Your bag'))), list(mine(), i => [button(L('넣기', 'Ranger', 'Put away'), () => move(i, { in: 'place', id: m.place, furniture: m.furniture }))], L('텅 비었다.', 'Il est vide.', 'It’s empty.'))))];
  }
  function cook(m: Extract<typeof mode, { kind: 'cook' }>): Kid[] {
    const have = [...mine(), ...kept(m.place)], n = (t: string) => have.reduce((s, i) => s + (i.type === t ? i.qty : 0), 0), wants = (r: (typeof lore.recipes)[number]) => [...Object.entries(r.needs), ...(r.has ?? []).map(x => [x, 1] as [string, number])].map(([t, q]) => ({ t, q, ok: n(t) >= q })), all = lore.recipes.map(r => ({ r, miss: wants(r).filter(x => !x.ok).length })).sort((a, b) => a.miss - b.miss || a.r.level - b.r.level || a.r.minutes - b.r.minutes), r = all.find(x => x.r.id === m.recipe) ?? all[0], need = wants(r.r);
    return [h('header', {}, h('h2', {}, ...two(L('부엌', 'La cuisine', 'The kitchen'))), closer()), h('div', { class: 'two cook' },
      h('nav', { 'aria-label': 'Recipes' }, ...all.map(x => { const b = button(x.r.name, () => { m.recipe = x.r.id; draw(); }, 'card'); b.setAttribute('aria-pressed', String(x === r)); if (!x.miss) b.append(h('mark', { lang }, ko ? '재료 다 있음' : 'tout est là')); return b; })),
      h('article', {}, h('h3', { lang }, r.r.name.text), full() && h('p', { class: 'en' }, r.r.name.en), h('p', { lang, class: 'about' }, r.r.about.text), full() && h('p', { class: 'en' }, r.r.about.en),
        h('ul', { class: 'needs-of' }, ...need.map(x => { const t = sim.itemTypes.get(x.t)!; return h('li', { class: x.ok ? 'ok' : '' }, h('span', { lang }, t.name.text), x.q > 1 && ` ×${x.q}`, full() && h('small', {}, bare(t.name.en))); })),
        h('ol', {}, ...r.r.steps.map(s => h('li', {}, h('span', { lang }, s.text), full() && h('small', {}, s.en)))),
        button(r.miss ? L('재료가 부족해요', 'Il manque des ingrédients', 'Ingredients are missing') : L(`만들기, ${r.r.minutes}분`, `Préparer, ${r.r.minutes} min`, `Cook it, ${r.r.minutes} min`), () => act({ do: 'cook', recipe: r.r.id, at: m.furniture, place: m.place, items: [] }, true), 'go', !!r.miss)))];
  }
  const closer = () => h('button', { type: 'button', class: 'x', onclick: shut }, ko ? '닫기' : 'Fermer', full() && h('small', {}, 'Close'));
  function draw(): void { if (!sheet) return; const keep = (sheet.querySelector('.scroll') as HTMLElement | null)?.scrollTop ?? 0; const kids = mode.kind === 'bag' ? bag() : mode.kind === 'store' ? store(mode) : cook(mode); sheet.replaceChildren(kids[0] as Node, h('div', { class: 'scroll' }, ...kids.slice(1))); (sheet.querySelector('.scroll') as HTMLElement).scrollTop = keep; sheet.dataset.kind = mode.kind; }
  function shut(): void { if (!sheet) return; sheet.remove(); sheet = null; v.keys.release('things'); (back ?? ui.parentElement?.querySelector('canvas') as HTMLElement | null)?.focus(); back = null; }
  function open(m: typeof mode): void { if (v.keys.held() && v.keys.held() !== 'things') return; mode = m; if (!sheet) { back = document.activeElement as HTMLElement | null; sheet = h('div', { class: 'th-sheet', role: 'dialog', 'aria-label': 'Things', tabindex: '-1' }); root.append(sheet); v.keys.hold('things'); } draw(); sheet.focus({ preventScroll: true }); }
  v.keys.on('KeyI', () => open({ kind: 'bag' })); v.keys.on('KeyI', shut, 'things'); v.keys.on('Escape', shut, 'things');
  // The stove, the fridge and every cupboard at home open here.
  sim.bus.on('action.done', d => {
    if (d.by !== PLAYER || !d.result.ok || d.action.do !== 'use') return; const a = d.action, home = sim.households.get(sim.player.household!)?.home; if (a.place !== home) return; const f = sim.service('interiors').of(a.place)?.furniture.find(x => x.id === a.furniture); if (!f) return;
    if (a.use === 'cook') open({ kind: 'cook', furniture: f.id, place: a.place, recipe: null }); else if (a.use === 'store') { const n = sim.service('interiors').name?.(f.kind); open({ kind: 'store', furniture: f.id, place: a.place, name: n ?? L('수납장', 'Le placard', 'Cupboard') }); }
  });
} };
export default view;
