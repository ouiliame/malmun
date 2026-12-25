import { PLAYER, type LocalText, type Offer, type View } from '../../core';
import './hud.css';
import { makeMenu } from './menu';
import { ahead, note, pressing, today } from './next';
import { makeDay } from './day';
const NEEDS = [['fed', '배', 'faim', 'Food'], ['rested', '기운', 'énergie', 'Energy'], ['health', '건강', 'santé', 'Health'], ['mood', '기분', 'moral', 'Mood'], ['warmth', '온기', 'chaleur', 'Warmth']] as const;
/** Five bars, the time, what the day still holds, the money, one prompt, one line of news. Everything else belongs to the world. */
const view: View = { id: 'hud', setup(v) {
  const { sim, ui } = v, ko = sim.plan.lang === 'ko', el = document.createElement('div'); el.className = 'hud'; el.dataset.city = sim.city;
  el.innerHTML = `<div class="when"><b class="clock"></b><span class="date"></span><canvas class="day" aria-hidden="true"></canvas><button class="next" type="button" hidden aria-label="What is coming; opens the notebook"></button></div><div class="purse"></div><div class="needs" role="group" aria-label="How you are">${NEEDS.map(n => `<div class="need" data-n="${n[0]}"><span lang="${sim.plan.lang}">${ko ? n[1] : n[2]}</span><i role="meter" aria-label="${n[3]}" aria-valuemin="0" aria-valuemax="100"><u></u></i><em>${n[3]}</em></div>`).join('')}</div><div class="arrive" aria-live="polite"></div><button class="do" hidden></button><div class="news" aria-live="polite"></div><nav class="tools" aria-label="Things to open"></nav><p class="how"></p>`; ui.append(el);
  const $ = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!, clock = $('.clock'), date = $('.date'), purse = $('.purse'), prompt = $<HTMLButtonElement>('.do'), arrive = $('.arrive'), news = $('.news'), bars = NEEDS.map(n => $(`[data-n=${n[0]}]`)); let offer: Offer | null = null, wait = 0, quarter = '', newsUntil = 0, howUntil = 0; const next = $<HTMLButtonElement>('.next'), needs = $('.needs'), strip = makeDay(sim, $<HTMLCanvasElement>('.day')), touch = matchMedia('(pointer: coarse)').matches;
  const help = (t: LocalText) => (sim.settings.help === 'full' ? `<small>${t.en}</small>` : ''), set = (e: HTMLElement, s: string) => { if (e.textContent !== s) e.textContent = s; };
  const act = () => { if (offer) { const r = sim.act(PLAYER, offer.action); if (!r.ok && r.note) sim.bus.emit('notice', { text: r.note, tone: 'plain' }); wait = 0; } }; v.keys.on('KeyE', act); prompt.onclick = act;
  // ---------- what can be opened ----------
  const TOOLS = [['KeyI', '가방', 'Sac', 'Bag', 'I'], ['KeyM', '지도', 'Plan', 'Map', 'M'], ['KeyF', '사람들', 'Proches', 'People', 'F'], ['KeyB', '수첩', 'Carnet', 'Phrases', 'B'], ['Escape', '메뉴', 'Menu', 'Menu', 'Esc']] as const, tools = $('.tools');
  for (const [code, k, f, e, key] of TOOLS) { const b = document.createElement('button'); b.type = 'button'; b.dataset.key = code; b.innerHTML = `<span lang="${sim.plan.lang}">${ko ? k : f}</span><small>${e}</small><kbd>${key}</kbd>`; b.onclick = () => (code === 'Escape' ? menu.show() : v.keys.press(code)); tools.append(b); }
  const menu = makeMenu(v), book = sim.service('home').book; let read = book().length;
  // On the first morning, how to move, until you have.
  const how = $('.how'), from = { ...sim.player.pose }; if (sim.tick < 400) { if (touch) how.innerHTML = '<span>Left thumb walks</span><span>Right thumb looks</span>'; else how.textContent = `WASD or the arrows to walk, Shift to run. Drag to look around. E does what the prompt says.`; }
  // On a phone the bars go without their names until one is low or you touch them.
  needs.onclick = () => { needs.classList.add('named'); clearTimeout(naming); naming = setTimeout(() => needs.classList.remove('named'), 4000); }; let naming: ReturnType<typeof setTimeout> | undefined;
  // The next thing with an hour to it, and the face of whoever is waiting.
  next.onclick = () => v.keys.press('KeyJ'); let faceOf = '', dueShown = '', day = Math.floor(sim.now / 86400); const born = day;
  sim.bus.on('notice', n => { news.innerHTML = `<span lang="${sim.plan.lang}">${n.text.text}</span>${help(n.text)}`; news.dataset.tone = n.tone; news.classList.add('on'); newsUntil = performance.now() + 6000; });
  const upcoming = () => {
    const list = ahead(sim), d = list[0], key = d ? `${d.id}/${pressing(sim, d)}/${sim.settings.help}/${Math.floor(sim.now / 300)}/${sim.player.place}` : ''; strip.draw(list); if (key === dueShown) return; const fresh = d && dueShown.split('/')[0] !== d.id; dueShown = key; next.hidden = !d; if (!d) return;
    const n = note(sim, d), l = sim.plan.lang, who = d.who && sim.people.get(d.who); next.dataset.press = (d.kind === 'bed' && d.at - sim.now < 5 * 3600) || (d.kind === 'rent' && d.at <= sim.now) ? 'go' : pressing(sim, d);
    if (faceOf !== (d.who ?? '') || !next.firstChild) { faceOf = d.who ?? ''; next.innerHTML = '<span class="face"></span><span class="what"></span>'; if (who) next.firstElementChild!.append(v.service('people').portrait(who, 96)); }
    next.querySelector('.what')!.innerHTML = `<b lang="${l}"${sim.settings.help === 'hint' ? ` title="${d.title.en}"` : ''}>${d.title.text}${sim.settings.help === 'full' && d.title.en !== d.title.text ? `<i lang="en">${d.title.en}</i>` : ''}</b><span lang="${l}"${sim.settings.help === 'hint' ? ` title="${n.en}"` : ''}>${n.text}</span>${help(n)}`;
    if (fresh) { next.classList.remove('fresh'); void next.offsetWidth; next.classList.add('fresh'); }
  };
  v.frame(f => {
    // The calendar is short here, and the first morning is the time to say so.
    const d0 = Math.floor(sim.now / 86400); if (d0 !== day && !sim.skipping) { if (day === born && d0 === born + 1 && sim.settings.help !== 'none') { how.textContent = 'A month here lasts one week, Monday to Sunday, and a season three. Rent falls due once a month.'; howUntil = performance.now() + 14000; } day = d0; }
    if ((wait -= f.dt) > 0) return; wait = 0.2; const p = sim.player; el.dataset.help = sim.settings.help; set(clock, sim.lang.clock(sim.now)); const td = today(sim), full = sim.settings.help === 'full'; const dh = `<span lang="${sim.plan.lang}"${sim.settings.help === 'hint' ? ` title="${td.en}"` : ''}>${td.text}</span>${full ? `<small>${td.en}</small>` : ''}`; if (date.dataset.h !== dh) { date.dataset.h = dh; date.innerHTML = dh; } set(purse, sim.lang.money(p.money));
    NEEDS.forEach((n, i) => { const k = p.needs[n[0]], b = bars[i]; (b.querySelector('u') as HTMLElement).style.transform = `scaleX(${k})`; b.querySelector('i')!.setAttribute('aria-valuenow', `${Math.round(k * 100)}`); b.classList.toggle('low', k < 0.25); });
    upcoming(); offer = p.doing.furniture && /^(eat|drink)$/.test(p.doing.act) ? null : sim.offers()[0] ?? null; /* Nothing is asked of anybody with a full mouth. */ const html = offer && !v.keys.held() ? `<kbd>E</kbd><span lang="${sim.plan.lang}">${offer.label.text}</span>${help(offer.label)}` : ''; if (prompt.innerHTML !== html) prompt.innerHTML = html; prompt.hidden = !html;
    const layer = v.keys.held(); tools.hidden = !!layer; el.classList.toggle('under', layer === 'menu' || layer === 'map' || (layer === 'work' && !!ui.querySelector('.wk-stack'))); if (layer === 'family') read = book().length; tools.querySelector('[data-key=KeyF]')!.classList.toggle('new', book().length > read);
    if (howUntil && performance.now() > howUntil) { how.textContent = ''; howUntil = 0; }
    if (how.textContent && !howUntil && (Math.hypot(p.pose.x - from.x, p.pose.z - from.z) > 9 || layer)) how.textContent = '';
    const q = sim.plan.quarterAt(p.pose.x, p.pose.z); if (q !== quarter) { quarter = q; const n = sim.plan.brief.quarters.find(x => x.id === q)!.name; arrive.innerHTML = `<span lang="${sim.plan.lang}">${n.text}</span>${help(n)}`; arrive.classList.remove('on'); void arrive.offsetWidth; arrive.classList.add('on'); }
    if (newsUntil && performance.now() > newsUntil) { news.classList.remove('on'); newsUntil = 0; }
  }, 95);
} };
export default view;
