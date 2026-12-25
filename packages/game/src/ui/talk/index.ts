import '../../lang/talk/contract';
import type { Idea, Phrase } from '../../lang/talk/contract';
import { cover, glue, split } from '../../lang/talk/join';
import { meaning, PLAYER, type LocalText, type Meaning, type PersonId, type Token, type Utterance, type View } from '../../core';
import { h } from './dom';
import { makeVoice } from './voice';
import './talk.css';

type Tray = 'ideas' | 'words' | 'point' | 'book';
const LEVEL = { full: 'on', hint: 'hints', none: 'off' } as const, NEXT = { full: 'hint', hint: 'none', none: 'full' } as const;
const FELT = {
  ko: { up2: ['활짝 웃는다', 'smiles broadly'], up: ['표정이 부드러워진다', 'softens'], down: ['표정이 굳는다', 'stiffens'], down2: ['눈살을 찌푸린다', 'frowns'] },
  fr: { up2: ['a un grand sourire', 'smiles broadly'], up: ['se détend', 'softens'], down: ['se ferme', 'stiffens'], down2: ['fronce les sourcils', 'frowns'] },
} as const;

/** The conversation: their words on the picture, yours on a sheet at the bottom edge. Also the notebook, and voices overheard in the street. */
const view: View = { id: 'talk', setup(v) {
  const { sim, ui } = v, lang = sim.plan.lang, ko = lang === 'ko', dlg = sim.service('dialogue'), book = sim.service('phrasebook'), words = sim.service('words'), voice = makeVoice(sim); sim.settings.turns = 'paced';
  const root = h('div', { class: 'tk', 'data-city': sim.city }), lines = h('div', { class: 'tk-lines', role: 'log', 'aria-live': 'polite', tabindex: '-1' }), set = h('div', { class: 'tk-set' }), tray = h('div', { class: 'tk-tray', role: 'tabpanel' }), tabs = h('div', { class: 'tk-tabs' }), air = h('div');
  const input = h('input', { type: 'text', lang, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'send', 'aria-label': ko ? 'Your line in Korean' : 'Your line in French' });
  const go = h('button', { class: 'go', type: 'button', lang }, ko ? '말하기' : 'Dire'), mic = h('button', { class: 'mic', type: 'button', 'aria-label': 'Speak your line' }, 'Speak'), sheet = h('div', { class: 'tk-sheet' }, h('div', { class: 'tk-compose' }, set, voice.canListen && mic, go), tabs, tray), panel = h('div', { class: 'tk-talk', hidden: true }, lines, sheet);
  root.append(air, panel); ui.append(root);

  let open: number | null = null, pieces: string[] = [], idea: Idea | null = null, reveal = 0, where: Tray = 'ideas', spoken = false, past: string[] = [], back = -1, wait: HTMLElement | null = null, pop: HTMLElement | null = null, pointing: LocalText | null = null, fine = matchMedia('(pointer: fine)').matches;
  const help = () => sim.settings.help, other = () => sim.service('talk').current(PLAYER)?.people.find(p => p !== PLAYER) ?? null, text = () => pieces.reduce((t, p) => glue(t, p, lang), '') + (input.value.trim() ? `${pieces.length ? ' ' : ''}${input.value.trim()}` : '');
  const tr = (l: string, f: string) => (ko ? l : f);

  // ---------- words ----------
  function shut(): void { pop?.remove(); pop = null; root.querySelectorAll('[aria-expanded=true]').forEach(e => e.setAttribute('aria-expanded', 'false')); }
  function look(t: Token, at: HTMLElement, line: Utterance | null): void {
    const again = at.getAttribute('aria-expanded') === 'true'; shut(); if (again) return; at.setAttribute('aria-expanded', 'true'); dlg.thinking(); const plain = help() !== 'none' || dlg.explained(t.lemma!), inTalk = open !== null && line && line.by !== PLAYER;
    pop = h('div', { class: 'tk-word', role: 'dialog', 'aria-label': t.text }, h('b', { lang }, t.lemma ?? t.text), t.say && help() !== 'none' && h('small', {}, t.lemma && t.lemma !== t.text ? `${t.text} ${t.say}` : t.say), plain && t.en && h('p', { class: 'en' }, t.en), plain && t.note && h('p', { class: 'note' }, t.note), t.check && help() === 'full' && h('p', { class: 'note' }, 'Not yet checked by a native speaker.'),
      h('span', { class: 'got', title: 'How well you know this word' }, h('i', { style: `width:${Math.round(words.strength(t.lemma!) * 100)}%` })),
      h('div', { class: 'ways' }, voice.canSpeak() && h('button', { type: 'button', onclick: () => voice.speak(t.text, null, true) }, 'Hear it'), inTalk && h('button', { type: 'button', onclick: () => { shut(); askWord(t.text); } }, 'Ask what it means'), line && h('button', { type: 'button', onclick: (e: Event) => { book.keep(line, t); (e.currentTarget as HTMLElement).textContent = 'Kept'; } }, 'Keep')));
    root.append(pop); const r = at.getBoundingClientRect(), w = pop.offsetWidth, ph = pop.offsetHeight, W = ui.clientWidth; pop.style.left = `${Math.max(12, Math.min(W - w - 12, r.left + r.width / 2 - w / 2))}px`; pop.style.top = `${r.top - ph - 8 > 8 ? r.top - ph - 8 : r.bottom + 8}px`;
  }
  /** A line as words you can touch. New words carry a line under them that thins out as you learn them. */
  function wording(txt: string, tokens: Token[], line: Utterance | null): Node[] {
    let i = 0; return cover(txt, tokens).map(p => { if (typeof p === 'string') return p.trim() ? h('span', { class: 'p', style: `--i:${i}` }, p) : document.createTextNode(p); const fresh = Math.max(0, 1 - words.strength(p.lemma!) * 2.2), b = h('button', { class: 'w', type: 'button', lang, 'aria-expanded': 'false', style: `--i:${i++};--new:${Math.round(fresh * 100)}%`, onclick: (e: Event) => { e.stopPropagation(); look(p, b, line); } }, p.text); return b; });
  }
  function askWord(w: string): void { say(tr(`“${w}”가 무슨 뜻이에요?`, `Qu’est-ce que ça veut dire, « ${w} » ?`), meaning({ act: 'repair', want: 'meaning', of: w })); }

  // ---------- lines ----------
  const drawn = new Set<number>();
  function show(line: Utterance): void {
    drawn.add(line.id);
    const me = line.by === PLAYER, p = sim.person(line.by), last = lines.lastElementChild as HTMLElement | null, same = last?.dataset.by === line.by, n = dlg.called(line.by), secs = me ? 0 : dlg.seconds(line), count = Math.max(1, line.tokens.filter(t => t.lemma).length); wait?.remove(); wait = null; shut();
    if (!same) for (const e of lines.children) if (e !== lines.lastElementChild) e.classList.add('old');
    const say = h('span', { class: 'tk-say', lang }, ...wording(line.text, line.tokens, line)), el = h('div', { class: `tk-line${me ? ' me' : ''}${!me && line.text.length > (sim.plan.lang === 'ko' ? 44 : 95) ? ' long' : ''}${me ? '' : ' speaking'}`, 'data-by': line.by, 'data-line': line.id, style: `--beat:${(secs / count).toFixed(2)}s` }, !me && named !== line.by && h('p', { class: 'tk-who' }, h('span', { lang }, n.text), help() === 'full' && h('small', {}, n.en)), say);
    gloss(el, line);
    if (me && help() !== 'none') for (const s of line.meaning.slips.slice(0, 2)) el.append(h('span', { class: 'tk-slip' }, h('span', {}, h('b', { lang }, s.better), help() === 'full' && ` ${s.note}`)));
    if (!me) named = line.by; lines.append(el); while (lines.children.length > 40) lines.firstElementChild!.remove(); [...lines.children].forEach((e, i) => e.classList.toggle('first', !i)); requestAnimationFrame(() => { lines.scrollTop = lines.scrollHeight; });
    if (!me) { voice.speak(line.text, p); setTimeout(() => el.classList.remove('speaking'), secs * 1000 + 400); }
  }
  /** The English under a line, or the button that brings it. A line written by hand may get its own English a moment after it is said, so this can be called again. */
  function gloss(el: HTMLElement, line: Utterance): void {
    const had = el.querySelector('.tk-en, .tk-more'); if (!line.en || !line.meaning.acts.length || help() === 'none') { had?.remove(); return; } const english = () => h('span', { class: 'tk-en' }, h('span', {}, line.en));
    const fresh = help() === 'full' || had?.classList.contains('tk-en') ? english() : h('button', { class: 'tk-more', type: 'button', onclick: (e: Event) => { e.stopPropagation(); (e.currentTarget as HTMLElement).replaceWith(english()); lines.scrollTop = lines.scrollHeight; } }, 'English'); if (had) had.replaceWith(fresh); else el.querySelector('.tk-say')!.after(fresh);
  }
  function felt(who: PersonId, delta: number): void {
    const f = FELT[lang][delta > 0.05 ? 'up2' : delta > 0 ? 'up' : delta < -0.05 ? 'down2' : 'down'], e = h('p', { class: 'tk-who tk-felt', 'data-good': delta > 0 ? 'yes' : 'no', 'data-by': '' }, h('span', { lang }, f[0]), help() === 'full' && h('small', {}, `${sim.person(who).sex === 'f' ? 'She' : 'He'} ${f[1]}`)); lines.append(e); lines.scrollTop = lines.scrollHeight;
  }

  // ---------- your line ----------
  const placeholder = () => { input.placeholder = pieces.length ? '' : help() === 'none' ? '' : pointing ? tr('이거 …', 'Ça, …') : fine ? 'Type, or choose below' : 'Tap to type'; };
  function draw(): void { set.replaceChildren(...pieces.map((p, i) => h('button', { class: `t${idea?.vary && idea.tokens.length && /\d|^(한|두|세|네|다섯|여섯|일곱|여덟|아홉|un|une|deux|trois|quatre|cinq|six|sept|huit|neuf)$/i.test(p) ? ' swap' : ''}`, type: 'button', lang, 'aria-label': `Remove ${p}`, onclick: (e: Event) => { e.stopPropagation(); pieces.splice(i, 1); idea = null; draw(); fill(); } }, p)), input); go.disabled = !text() && !pointing; placeholder(); }
  function put(list: string[], from: Idea | null): void { pieces = list; idea = from; input.value = ''; spoken = false; dlg.thinking(); draw(); }
  function say(line = text(), m?: Meaning): void {
    if (open === null || (!line && !pointing)) return; voice.hush(); voice.stop(); const opt = spoken ? { spoken: true } : {}; if (line && line !== past.at(-1)) past.push(line); back = -1;
    pieces = []; input.value = ''; idea = null; pointing = null; reveal = 0; draw(); const c = sim.service('talk'); if (m || spoken) c.say(PLAYER, line, { ...opt, ...(m ? { meaning: m } : {}) }); else sim.act(PLAYER, { do: 'say', text: line || tr('이거요.', 'Ça.'), to: c.current(PLAYER)!.people.filter(p => p !== PLAYER) }); spoken = false; waiting = performance.now() + 250; wake = 0; if (fine) input.focus();
  }
  let waiting = 0, wake = 0; /** Whose name stands above the latest line; it is written again only when someone else speaks. */ let named: PersonId | null = null;

  // ---------- the tray ----------
  const chip = (label: string, en: string, fn: () => void, cls = '') => h('button', { class: `c ${cls}`, type: 'button', onclick: (e: Event) => { e.stopPropagation(); dlg.thinking(); fn(); if (pieces.length) (fine ? input : go).focus({ preventScroll: true }); /* So that Enter says it. */ } }, h('span', { lang }, label), en && help() === 'full' && h('small', {}, en));
  function fill(): void {
    if (open === null) return; const at = tray.scrollTop, kids: HTMLElement[] = [], lvl = help();
    if (where === 'ideas') {
      if (idea?.vary && lvl !== 'none') {
        const d = idea.vary, change = (c: Parameters<typeof dlg.vary>[1]) => { const i = dlg.vary(idea!, c); put(split(i.text), i); fill(); };
        if (d.name) { const box = h('input', { type: 'text', class: 'tk-name', 'aria-label': 'Your name', placeholder: 'Your name', maxlength: 24, autocomplete: 'off' }); box.addEventListener('input', () => { const i = dlg.vary(idea!, { name: box.value || 'Alex' }); put(split(i.text), i); }); box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') say(); }); kids.push(box); }
        if (d.qty !== undefined) kids.push(h('div', { class: 'tk-row' }, ...Array.from({ length: Math.min(d.max ?? 6, 6) }, (_, i) => chip(String(i + 1), '', () => change({ qty: i + 1 }), `num${d.qty === i + 1 ? ' on' : ''}`))));
        for (const w of d.whats ?? []) kids.push(chip(w.text, w.en, () => change({ what: w.concept }), w.concept === d.what ? 'on' : ''));
        kids.push(chip('←', '', () => { put([], null); fill(); }, 'num'));
      } else for (const i of dlg.ideas(9)) kids.push(lvl === 'full' ? chip(i.text, i.en, () => { put(split(i.text), i); fill(); }) : h('button', { class: 'c plain', type: 'button', onclick: () => {
        // On demand, a sentence comes one word at a time: tap again for the next.
        const all = split(i.text), same = idea?.id === i.id; reveal = same ? Math.min(all.length, reveal + 1) : 1; put(all.slice(0, reveal), i.vary && reveal < all.length ? { ...i, vary: undefined } : i); if (reveal === all.length) fill(); } }, i.en));
    } else if (where === 'words') {
      const c = sim.service('talk').current(PLAYER), who = other(), now = [...pieces, ...(input.value.trim() ? split(input.value) : [])], me = sim.player, near = dlg.around().slice(0, 12).map(a => a.concept);
      const list = sim.lang.next(now, { speaker: me, listener: who ? sim.person(who) : null, place: me.place ? sim.place(me.place) : null, before: c?.lines ?? [], now: sim.now, near }, l => lvl === 'full' || words.strength(l) > 0.04);
      for (const n of list.slice(0, 28)) kids.push(chip(n.piece, n.en, () => { if (input.value.trim()) { pieces.push(...split(input.value)); input.value = ''; } const g = glue(pieces.at(-1) ?? '', n.piece, lang, n.role); if (pieces.length && !g.includes(' ')) pieces[pieces.length - 1] = g; else pieces.push(n.piece); idea = null; dlg.thinking(); draw(); fill(); }));
      if (!kids.length) kids.push(h('p', {}, words.due(1).length ? 'No word you know fits next. Type the rest, or point.' : 'Words you hear, read and use collect here.'));
    } else if (where === 'point') {
      for (const a of dlg.around()) kids.push(chip(a.name.text, a.name.en, () => { const on = pointing?.text === a.name.text; pointing = on ? null : a.name; dlg.point(on ? null : a.concept); draw(); fill(); }, pointing?.text === a.name.text ? 'on' : '')); if (!kids.length) kids.push(h('p', {}, 'Nothing here to point at.'));
    } else {
      for (const p of book.all().filter(p => p.kind !== 'word').slice(0, 40)) kids.push(chip(p.better ?? p.text, p.en, () => { put(split(p.better ?? p.text), null); })); if (!kids.length) kids.push(h('p', {}, 'Lines that people understood collect here, ready to use again.'));
    }
    tray.replaceChildren(...kids); tray.scrollTop = at;
  }
  function bar(): void {
    const all: [Tray, string][] = [['ideas', 'Ideas'], ['words', 'Words'], ['point', 'Point'], ['book', 'Saved']], tab = ([id, label]: [Tray, string]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(where === id), onclick: () => { where = id; idea = null; tray.scrollTop = 0; bar(); fill(); } }, label);
    tabs.replaceChildren(...all.filter(t => help() !== 'none' || t[0] !== 'ideas').map(tab), h('span', { class: 'gap' }), h('button', { class: 'lvl', type: 'button', title: 'How much English you see', onclick: level }, 'English ', h('b', {}, LEVEL[help()])), h('button', { class: 'out', type: 'button', onclick: () => dlg.leave() }, 'Leave'));
  }
  function level(): void { sim.settings.help = NEXT[help()]; if (help() === 'none' && where === 'ideas') where = 'words'; if (help() === 'full') where = 'ideas'; redraw(); }
  function redraw(): void { drawn.clear(); const c = sim.service('talk').current(PLAYER); lines.replaceChildren(); named = null; for (const l of c?.lines ?? []) { const s = voice.speak; voice.speak = () => {}; show(l); voice.speak = s; } lines.querySelectorAll('.speaking').forEach(e => e.classList.remove('speaking')); bar(); draw(); fill(); }

  // ---------- opening and closing ----------
  function start(id: number): void { closeBook(); open = id; walking = true; ui.dataset.talking = ''; panel.hidden = false; v.keys.hold('talk'); pieces = []; input.value = ''; idea = null; pointing = null; where = help() === 'none' ? 'words' : 'ideas'; redraw(); if (fine) requestAnimationFrame(() => input.focus()); }
  function end(): void { if (open === null) return; open = null; delete ui.dataset.talking; panel.hidden = true; v.keys.release('talk'); voice.stop(); shut(); input.blur(); wait?.remove(); wait = null; ui.parentElement?.querySelector('canvas')?.focus(); }
  sim.bus.on('talk.opened', d => { if (d.people.includes(PLAYER)) start(d.talk); }); sim.bus.on('talk.closed', d => { if (d.talk === open) end(); });
  sim.bus.on('talk.said', ({ talk, line }) => { if (open !== null && talk === open) { const el = drawn.has(line.id) ? lines.querySelector<HTMLElement>(`[data-line="${line.id}"]`) : null; if (!drawn.has(line.id)) show(line); else if (el && el.querySelector('.tk-en')?.textContent !== line.en) gloss(el, line); if (line.by !== PLAYER) { waiting = 0; if (!pieces.length && !input.value) fill(); } } else if (line.by !== PLAYER) overhear(line); });
  sim.bus.on('talk.felt', d => { if (d.about === PLAYER && open !== null && d.talk === open) felt(d.who, d.delta); });
  v.keys.on('Escape', () => { if (pop) shut(); else if (pieces.length || input.value) { put([], null); fill(); } else dlg.leave(); }, 'talk');
  v.keys.on('KeyB', () => openBook()); v.keys.on('Escape', () => closeBook(), 'book'); v.keys.on('KeyB', () => closeBook(), 'book');
  go.onclick = () => say(); set.onclick = () => input.focus(); lines.onclick = () => { shut(); dlg.hurry(); lines.querySelectorAll('.speaking').forEach(e => e.classList.remove('speaking')); };
  mic.onclick = () => { mic.classList.add('on'); mic.textContent = 'Listening'; sim.settings.speech = true; voice.listen((t, done) => { pieces = []; idea = null; input.value = t; spoken = true; dlg.thinking(); draw(); if (done) { put(split(t), null); spoken = true; } }, () => { mic.classList.remove('on'); mic.textContent = 'Speak'; }); };
  /** The key that was carrying you along when somebody spoke is still down; it is not a letter. */ let walking = false;
  let typed = 0; input.addEventListener('input', () => { spoken = false; dlg.thinking(); go.disabled = !text(); clearTimeout(typed); if (where === 'words') typed = window.setTimeout(fill, 160); });
  input.addEventListener('keydown', e => {
    if (e.repeat && walking) { e.preventDefault(); return; } walking = false; if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); say(); } else if (e.key === 'Backspace' && !input.value && pieces.length) { e.preventDefault(); input.value = pieces.pop()!; idea = null; draw(); input.focus(); } else if (e.key === 'ArrowDown') { e.preventDefault(); (tray.querySelector('button') as HTMLElement | null)?.focus(); }
    else if (e.key === 'ArrowUp' && past.length) { e.preventDefault(); back = back < 0 ? past.length - 1 : Math.max(0, back - 1); put([], null); input.value = past[back]; draw(); input.focus(); }
  });
  tray.addEventListener('keydown', e => { const all = [...tray.querySelectorAll('button')], i = all.indexOf(document.activeElement as HTMLButtonElement); if (e.key === 'ArrowRight' || e.key === 'ArrowDown') all[Math.min(all.length - 1, i + 1)]?.focus(); else if (e.key === 'ArrowLeft') all[Math.max(0, i - 1)]?.focus(); else if (e.key === 'ArrowUp') input.focus(); else return; e.preventDefault(); });
  // The sheet stays above a phone's keyboard, and the tray becomes one row while it is up.
  const vv = window.visualViewport, fit = () => { if (!vv) return; const up = innerHeight - vv.height > 120; panel.style.setProperty('--vh', `${Math.round(vv.height)}px`); panel.style.bottom = up ? `${Math.round(innerHeight - vv.height - vv.offsetTop)}px` : '0'; panel.classList.toggle('typing', up); lines.scrollTop = lines.scrollHeight; }; vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit); fit();

  // ---------- voices in the street ----------
  const heard: { by: PersonId; el: HTMLElement; until: number }[] = [], P = v.camera.position.clone();
  function overhear(line: Utterance): void {
    const p = sim.person(line.by), d = Math.hypot(p.pose.x - sim.player.pose.x, p.pose.z - sim.player.pose.z), mine = line.to.includes(PLAYER); if (d > (mine ? 16 : 8) || open !== null || p.place !== sim.player.place) return; for (const o of heard.splice(0)) if (o.by === line.by || heard.length > 1) o.el.remove(); else heard.push(o);
    const el = h('div', { class: 'tk-air' }, h('div', {}, h('span', { class: 'tk-say', lang }, line.text), help() === 'full' && line.en && h('span', { class: 'tk-en' }, h('span', {}, line.en)))); air.append(el); heard.push({ by: line.by, el, until: performance.now() + 2200 + dlg.seconds(line) * 1000 }); if (mine) voice.speak(line.text, p);
  }

  // ---------- the notebook ----------
  let page: HTMLElement | null = null, sort: Phrase['kind'] | 'all' = 'all';
  function closeBook(): void { if (!page) return; page.remove(); page = null; v.keys.release('book'); shut(); }
  function openBook(): void {
    if (open !== null) return; const first = !page; page?.remove(); shut(); if (first) v.keys.hold('book'); const list = book.all().filter(p => sort === 'all' || p.kind === sort), sorts = [['all', 'All'], ['said', 'You said'], ['heard', 'You heard'], ['word', 'Words']] as const;
    const entry = (p: Phrase) => { const who = p.with && sim.people.has(p.with) ? dlg.called(p.with) : null, spot = p.place ? sim.place(p.place).name : null;
      const el = h('article', {}, h('div', { class: 's', lang }, ...wording(p.better ?? p.text, p.better ? sim.lang.tokens(p.better) : p.tokens, null)), p.en && help() !== 'none' && h('p', {}, p.en), p.better && h('p', {}, 'You said: ', h('span', { lang }, p.text)), h('p', { class: 'where' }, [who && `${p.kind === 'said' ? 'To' : 'From'} ${help() === 'none' ? who.text : who.en}`, spot?.en && `at the ${spot.en}`.replace(/the (?=[A-Z])/, ''), `${sim.lang.date(p.at)}${p.times > 1 ? `, ${p.times} times` : ''}`].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase())), h('div', { class: 'ways' }, voice.canSpeak() && h('button', { type: 'button', onclick: () => voice.speak(p.better ?? p.text, null, true) }, 'Hear it'), h('button', { type: 'button', onclick: () => { book.drop(p.id); el.remove(); } }, 'Remove'))); return el; };
    page = h('section', { class: 'tk-book', role: 'dialog', 'aria-label': 'Phrasebook', style: first ? undefined : 'animation:none' }, h('header', {}, h('h2', { lang }, ko ? '수첩' : 'Carnet'), h('button', { type: 'button', onclick: closeBook }, 'Close')), h('div', { class: 'sorts' }, ...sorts.map(([id, label]) => h('button', { type: 'button', 'aria-pressed': String(sort === id), onclick: () => { sort = id; openBook(); } }, label))), ...(list.length ? list.map(entry) : [h('p', { class: 'none' }, 'Lines you say that people understand are written here, with who heard them and where.')])); root.append(page); if (first) (page.querySelector('button') as HTMLElement).focus();
  }
  root.addEventListener('pointerdown', e => { if (pop && !pop.contains(e.target as Node) && !(e.target as HTMLElement).closest('.w')) shut(); });

  v.frame(() => {
    const now = performance.now(); if (waiting && open !== null && now > waiting) { waiting = 0; if (!wait) { wait = h('div', { class: 'tk-wait', 'aria-label': 'Thinking' }, h('i', {}, '.'), h('i', {}, '.'), h('i', {}, '.')); lines.append(wait); lines.scrollTop = lines.scrollHeight; wake = now + 3500; } } if (wait && now > wake) { wait.remove(); wait = null; }
    for (let i = heard.length - 1; i >= 0; i--) { const o = heard[i], p = sim.people.get(o.by); if (!p || now > o.until || open !== null) { o.el.remove(); heard.splice(i, 1); continue; } P.set(p.pose.x, p.pose.y + 1.95, p.pose.z).project(v.camera); const on = P.z < 1 && Math.abs(P.x) < 1.1; o.el.style.visibility = on ? '' : 'hidden'; if (on) o.el.style.transform = `translate(${Math.max(o.el.offsetWidth / 2 + 10, Math.min(ui.clientWidth - o.el.offsetWidth / 2 - 10, ((P.x + 1) / 2) * ui.clientWidth))}px, ${Math.max(70, ((1 - P.y) / 2) * ui.clientHeight)}px)`; }
  }, 96);
  // A saved game may resume in the middle of a talk.
  const c = sim.service('talk').current(PLAYER); if (c) queueMicrotask(() => start(c.id));
} };
export default view;
