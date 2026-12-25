import { clamp, dateOf, DAY, dist, HOUR, isOpen, MINUTE, PLAYER, type ConceptId, type Money, type PersonId, type Place, type Sim, type Vec3 } from '../../../core';
import { T, type Kit } from '../kit';
import type { Kind, Sit, Txt } from '../types';
import { idea, me, NO, says, thing, YES, you } from './street';

interface Lease { rent: Money; owed: Money; heating: Money }
/** The lease is kept by src/life/work; without that folder there is no rent to argue about. */
const lease = (sim: Sim): Lease | null => { try { return (sim.service('homes' as never) as { lease(): Lease | null }).lease(); } catch { return null; } };
const lord = (k: Kit): PersonId | null => { const h = k.me.household && k.sim.households.get(k.me.household); return h && h.rentTo && k.p(h.rentTo) ? h.rentTo : null; };

// ---------- The landlord ----------
export const landlord: Kind = {
  id: 'landlord', rest: 2,
  find(k) {
    const l = lease(k.sim), who = lord(k), home = k.home(PLAYER); if (!l || l.owed <= 0 || !who || !home || k.busy(who) || k.hours < 9 || k.hours > 20 || k.me.place === home || k.gap(PLAYER, k.at(home)) > 90) return false;
    k.begin('landlord', T('밀린 방세', 'Le loyer en retard', 'Rent overdue'), {}, { stage: 'come', r: { lord: who }, p: { home }, shown: true }); return true;
  },
  holds: s => (s.stage === 'come' || s.stage === 'asked' ? [s.r.lord] : []),
  tick(s, k) {
    const who = s.r.lord, l = lease(k.sim); if (!l || l.owed <= 0) return k.finish(s, true, 'paid', T('방세를 다 냈다', 'Le loyer est payé', 'The rent is paid'));
    if (s.stage === 'come') { if (k.since(s) > 2 * HOUR) k.stage(s, 'wait'); else if (!k.me.place && k.approach(who) && k.speak(who, T('안녕하세요. 이번 달 방세가 아직 {sum} 남았어요.', 'Bonjour. Il reste {sum} à payer pour le loyer.', 'Hello. There’s still {sum} owing on the rent.'), { sum: k.money(l.owed) }, [{ act: 'greet' }, { act: 'request', prop: { pred: 'act.pay', who: you, money: l.owed } }])) { k.stage(s, 'asked'); k.step(s, 'pay', T('{who}께 방세 내기, 아니면 사정 말하기', 'Payer {who}, ou expliquer la situation', 'Pay {who}, or explain'), { who: k.name(who) }, { who }); } }
    else if (s.stage === 'asked' && k.since(s) > 10 * MINUTE && !k.sim.service('talk').current(PLAYER)) { if (!s.d.answered) k.sim.service('mind').sway(who, PLAYER, { trust: -0.15 }, 'act.ignore'); k.stage(s, 'wait'); }
    else if (s.stage === 'wait' && k.since(s) > 3 * DAY) k.finish(s, false, 'owing');
  },
  hear(s, k, h) {
    const who = s.r.lord, l = lease(k.sim), a = h.act; if (h.who.id !== who || !l) return null; s.d.answered = true; if (a.act === 'greet') return h.all.length > 1 ? k.quiet : null;
    const y = says(a, k); if (a.act === 'pay' || (a.act === 'give' && k.about(a, 'item.money')) || (y === 'yes' && (a.act !== 'promise' || k.about(a, 'act.pay')))) {
      const n = Math.min(l.owed, k.me.money, (a.act === 'pay' && a.money) || l.owed); if (n <= 0) return k.reply(who, T('지금 돈이 없으신 거예요? 그럼 언제 되세요?', 'Vous n’avez pas la somme ? Alors, quand ?', 'You don’t have it? Then when?'), {}, [{ act: 'ask', seek: 'when', prop: { pred: 'act.pay', who: you } }]);
      k.sim.pay(PLAYER, who, n, 'act.rent'); l.owed -= n; if (l.owed > 0) { k.sim.service('mind').sway(who, PLAYER, { trust: 0.05 }, 'act.pay'); return k.reply(who, T('네, {sum} 받았어요. 나머지는 다음에 주세요.', 'Bien, {sum}. Vous me donnerez le reste plus tard.', 'Right, {sum}. You can give me the rest later.'), { sum: k.money(n) }, [{ act: 'thank' }]); }
      k.sim.service('mind').sway(who, PLAYER, { trust: 0.18, like: 0.08 }, 'act.pay'); return k.reply(who, T('네, 다 받았습니다. 고마워요.', 'Le compte y est. Merci.', 'That’s all of it. Thank you.'), {}, [{ act: 'thank' }]);
    }
    if (a.act === 'insult' || k.grace(h.line.meaning) < -0.5) { k.deed(who, 'rent', 'act.insult', -0.7, { like: -0.35, trust: -0.3 }); k.stage(s, 'wait'); return k.reply(who, T('말씀이 너무 심하시네요. 이러시면 방 빼셔야 해요.', 'Ne me parlez pas sur ce ton. Sinon, il faudra partir.', 'Don’t speak to me like that. Otherwise you’ll have to leave.'), {}, [{ act: 'complain', prop: { pred: 'quality.rude' } }]); }
    if (['request', 'apologize', 'promise', 'tell', 'haggle', 'ask', 'no', 'decline', 'help_me'].includes(a.act)) {
      if (s.d.asked && a.act === 'apologize') return k.quiet; const o = k.view(who), sway = 0.3 + o.trust * 0.4 + o.like * 0.25 + k.grace(h.line.meaning) * 0.35 + (a.act === 'promise' ? 0.12 : a.act === 'apologize' ? 0.08 : a.act === 'no' || a.act === 'decline' ? -0.25 : 0) - (s.d.asked ? 0.25 : 0); s.d.asked = true;
      if (sway > 0.62 && l.heating > 0 && l.owed >= l.heating) { l.owed -= l.heating; l.heating = 0; return k.reply(who, T('사정이 그러시면… 난방비는 이번 달은 됐어요. 나머지는 천천히 주세요.', 'Bon, dans ce cas… je ne compte pas le chauffage ce mois-ci. Le reste, quand vous pourrez.', 'Well, in that case… I’ll forget the heating this month. The rest when you can.'), {}, [{ act: 'forgive' }]); }
      if (sway > 0.36) { k.stage(s, 'wait'); return k.reply(who, T('그래요, 며칠 더 기다릴게요. 약속은 꼭 지켜 주세요.', 'D’accord, je vous laisse quelques jours. Mais c’est promis, hein ?', 'All right, I’ll give you a few days. But keep your word.'), {}, [{ act: 'accept' }]); }
      return k.reply(who, T('저도 곤란해요. 조금이라도 지금 주세요.', 'Ça m’embête aussi. Donnez-moi au moins une partie.', 'It’s awkward for me too. Give me at least part of it now.'), {}, [{ act: 'request', prop: { pred: 'act.pay', who: you } }]);
    }
    return null;
  },
  ideas: (s, k, who) => (who === s.r.lord && s.stage !== 'come' ? [...(k.me.money > 0 ? [idea('지금 낼게요. 늦어서 죄송해요.', 'Je vous paie maintenant. Excusez-moi pour le retard.', 'I’ll pay you now. Sorry it’s late.', { act: 'pay' }, { act: 'apologize' })] : []), idea('며칠만 기다려 주시겠어요?', 'Vous pourriez attendre quelques jours, s’il vous plaît ?', 'Could you wait a few days?', { act: 'request', prop: { pred: 'act.wait', who: you } })] : []),
};

// ---------- The boiler in winter ----------
export const boiler: Kind = {
  id: 'boiler', rest: 45,
  find(k) { const home = k.home(PLAYER); if (!home || !lease(k.sim) || !lord(k) || !['winter', 'autumn'].includes(dateOf(k.now).season) || k.me.place !== home || !k.rng.chance(0.06)) return false; const s = k.begin('boiler', T('고장 난 보일러', 'La chaudière en panne', 'The broken boiler'), {}, { stage: 'cold', r: { lord: lord(k)! }, p: { home }, shown: true }); k.notice(T('방바닥이 차갑다. 보일러가 꺼졌다.', 'Le radiateur est froid. La chaudière ne marche plus.', 'The heating is cold. The boiler has gone out.'), {}, 'bad'); k.step(s, 'fix', T('집주인에게 말하기, 직접 고칠 사람 부르기, 아니면 이불 껴입기', 'Prévenir le propriétaire, trouver un réparateur, ou empiler les couvertures', 'Tell the landlord, find a repairer, or pile on the blankets'), {}, { who: s.r.lord, ...(k.home(s.r.lord) ? { place: k.home(s.r.lord)! } : {}) }); return true; },
  minute(s, k) {
    if (k.me.place === s.p.home) k.body(PLAYER, { warmth: k.mine(i => i.type === 'blanket') ? -0.0008 : -0.0035 }, 'feeling.cold');
    if (s.due && k.now >= s.due) { k.finish(s, true, 'fixed', T('방이 다시 따뜻하다', 'Il fait bon à nouveau', 'The room is warm again')); k.notice(T('보일러가 다시 돌아간다.', 'La chaudière est repartie.', 'The boiler is running again.'), {}, 'good'); } else if (k.now - s.at > 6 * DAY) k.finish(s, false, 'left');
  },
  hear(s, k, h) {
    const a = h.act; if (!['report', 'complain', 'tell', 'request', 'ask', 'help_me'].includes(a.act) || !k.about(a, 'item.boiler', 'item.heating', 'item.heater', 'item.radiator', 'feeling.cold', 'quality.cold', 'weather.cold', 'act.repair', 'act.fix', 'quality.broken', 'event.broken', 'event.breakdown', 'act.break') && !/보일러|난방|chaudière|chauffage|radiateur/i.test(h.line.text)) return null;
    if (h.who.id === s.r.lord) { if (s.due) return null; const g = k.grace(h.line.meaning) + k.view(h.who.id).trust * 0.5; if (g < -0.25) return k.reply(h.who.id, T('그렇게 말씀하시면 저도 도와드리기 싫네요.', 'Si vous le prenez comme ça, débrouillez-vous.', 'If you put it like that, sort it out yourself.'), {}, [{ act: 'decline' }]); s.due = k.now + (g > 0.35 ? 3 : 20) * HOUR; return k.reply(h.who.id, g > 0.35 ? T('어머, 추우셨겠다. 지금 바로 사람 부를게요.', 'Oh, vous devez avoir froid ! J’envoie quelqu’un tout de suite.', 'Oh, you must be freezing! I’ll send someone right away.') : T('알겠어요. 내일 사람 보낼게요.', 'D’accord. J’envoie quelqu’un demain.', 'All right. I’ll send someone tomorrow.'), {}, [{ act: 'promise', prop: { pred: 'act.repair' } }]); }
    const at = h.who.place && k.sim.place(h.who.place).kind; if (at !== 'hardware' && at !== 'workshop') return null; const sum = k.won(60000, 7500); if (!k.sim.pay(PLAYER, h.who.place!, sum, 'act.repair')) return k.reply(h.who.id, T('출장비까지 {sum}이에요. 돈 되시면 다시 오세요.', 'Avec le déplacement, ça fait {sum}. Revenez quand vous pourrez.', 'With the call-out it’s {sum}. Come back when you can.'), { sum: k.money(sum) }, [{ act: 'tell', prop: { pred: 'act.cost', money: sum } }]); s.due = k.now + 2 * HOUR; return k.reply(h.who.id, T('{sum} 받았습니다. 두 시간 안에 갈게요.', '{sum}, c’est bon. Je passe dans deux heures.', '{sum}, thank you. I’ll be there within two hours.'), { sum: k.money(sum) }, [{ act: 'promise', prop: { pred: 'act.repair' } }]);
  },
  ideas: (s, k, who) => (!s.due && (who === s.r.lord || ['hardware', 'workshop'].includes((k.sim.person(who).place && k.sim.place(k.sim.person(who).place!).kind) || '')) ? [idea('보일러가 고장 났어요. 방이 너무 추워요.', 'La chaudière est en panne. Il fait très froid.', 'The boiler is broken. My room is freezing.', { act: 'report', prop: { pred: 'act.break', what: thing('item.boiler') } })] : []),
};

// ---------- Papers ----------
const FEE = (k: Kit) => k.won(35000, 7500);
/** A residence card within ninety days, which is three lived weeks. A photo, a proof of address, a fee and an open counter. */
export const papers: Kind = {
  id: 'papers', rest: 1e6,
  find(k) {
    const home = k.home(PLAYER); if (!home || k.now - (k.sits[0]?.at ?? k.now) < 0.8 * DAY || k.sits.some(s => s.kind === 'papers')) return false; const hall = k.places(['cityhall'])[0]; if (!hall) return false;
    const s = k.begin('papers', k.ko ? T('외국인등록', '', 'Residence card') : T('', 'Le titre de séjour', 'Residence card'), {}, { stage: 'file', p: { hall: hall.id }, due: (k.sits[0]?.at ?? k.now) + 21 * DAY, shown: true }), st = k.places(['station'])[0];
    const i = k.sim.make('letter', 1, PLAYER, { in: 'person', id: PLAYER }, k.ko ? '외국인등록 안내' : 'Convocation'); s.i.letter = i.id;
    k.step(s, 'photo', T('역 사진 부스에서 증명사진 찍기', 'Faire des photos d’identité au photomaton de la gare', 'Get passport photos from the booth at the station'), {}, st ? { place: st.id } : {});
    k.step(s, 'proof', T('거주 확인서 받기: 집주인이나 믿을 만한 사람에게 부탁', 'Obtenir une attestation de domicile : propriétaire ou personne de confiance', 'Get a proof of address from the landlord, or someone who trusts you'), {}, lord(k) ? { who: lord(k)!, ...(k.home(lord(k)!) ? { place: k.home(lord(k)!)! } : {}) } : {});
    k.step(s, 'desk', T('{hall} 창구에 내기 (수수료 {sum})', 'Déposer le dossier : {hall} ({sum})', 'Hand it in at {hall} ({sum})', { check: 'Simplified: in reality this is handled by an immigration office (KR) or prefecture (FR); the fee is invented.' }), { hall: k.placeName(hall.id), sum: k.money(FEE(k)) }, { place: hall.id });
    k.notice(k.ko ? T('우편함에 편지가 왔다. 90일 안에 외국인등록을 해야 한다.', '', 'A letter in the box: register as a resident within ninety days.') : T('', 'Un courrier dans la boîte : votre titre de séjour, sous trois mois.', 'A letter in the box: apply for your residence card within three months.')); return true;
  },
  minute(s, k) { if (k.mine(i => i.type === 'id_photo')) k.tick(s, 'photo'); if (k.mine(i => i.type === 'home_proof')) k.tick(s, 'proof'); if (s.due && k.now > s.due && !s.d.late) { s.d.late = true; s.due = k.now + 7 * DAY; const m = k.won(100000, 9000); if (k.sim.pay(PLAYER, null, Math.min(m, k.me.money), 'law.fine')) k.sim.bus.emit('law.fined', { who: PLAYER, money: m, what: 'event.late_papers' }); k.notice(T('등록 기한이 지나 과태료 {sum}이 나왔다.', 'Délai dépassé : {sum} d’amende.', 'Past the deadline: a fine of {sum}.'), { sum: k.money(m) }, 'bad'); } },
  hear(s, k, h) {
    const who = h.who.id, a = h.act, clerk = h.who.place === s.p.hall && k.me.place === s.p.hall;
    if (clerk) { if (a.act === 'thank' || a.act === 'farewell' || (a.act === 'greet' && h.all.length > 1)) return null; return desk(s, k, who, k.grace(h.line.meaning)); }
    if (k.mine(i => i.type === 'home_proof') || !['request', 'ask', 'tell', 'help_me'].includes(a.act) || !k.about(a, 'item.document', 'item.paper', 'item.papers', 'item.proof', 'item.home_proof', 'item.certificate', 'item.contract', 'act.sign')) return null;
    const o = k.view(who), is = who === lord(k); if (!k.adult(h.who)) return null; if (!is && o.trust < 0.25) return k.reply(who, T('죄송하지만 그런 건 잘 아는 사이에서나….', 'Je suis désolé, mais on ne se connaît pas assez pour ça.', 'I’m sorry, but we don’t know each other well enough for that.', { fr: 'Pardon, mais on ne se connaît pas assez pour ça.' }), {}, [{ act: 'decline' }]);
    if (k.grace(h.line.meaning) < -0.3) return k.reply(who, T('부탁하시는 말투가 좀 그러네요.', 'On peut demander plus gentiment.', 'You could ask more nicely.'), {}, [{ act: 'decline' }]);
    k.sim.make('home_proof', 1, PLAYER, { in: 'person', id: PLAYER }, k.name(who)[k.ko ? 'ko' : 'fr']); k.tick(s, 'proof'); if (!is) k.sim.service('mind').sway(who, PLAYER, { owes: -0.2 }, 'act.sign'); return k.reply(who, T('네, 여기 서명했어요.', 'Voilà, c’est signé.', 'There, I’ve signed it.'), {}, [{ act: 'give', what: thing('item.home_proof') }]);
  },
  offers(s, k, p) {
    const out: { key: string; label: Txt; at: Vec3; rank?: number }[] = [], here = p.place ? k.sim.place(p.place).kind : null, st = k.places(['station'])[0];
    if (!k.mine(i => i.type === 'id_photo') && st && (here === 'station' || k.gap(PLAYER, k.at(st.id)) < 6)) out.push({ key: 'photo', label: T(`증명사진 찍기 (${k.money(price(k)).ko})`, `Photomaton (${k.money(price(k)).fr})`, 'Take passport photos'), at: { ...p.pose }, rank: 6 });
    if (p.place === s.p.hall && !k.staff(s.p.hall)) out.push({ key: 'box', label: T('서류 접수함에 넣기', 'Déposer dans la boîte', 'Leave the papers in the box'), at: { ...p.pose }, rank: 6 }); return out;
  },
  did(s, k, key) { if (key === 'photo') { const st = k.places(['station'])[0]; if (k.sim.pay(PLAYER, st?.id ?? null, price(k), 'act.buy')) { k.sim.make('id_photo', 1, PLAYER, { in: 'person', id: PLAYER }); k.tick(s, 'photo'); k.notice(T('눈을 감은 사진이 나왔다. 그래도 쓸 수 있다.', 'Les yeux à moitié fermés. Ça ira quand même.', 'Eyes half shut. It will do.')); } else k.notice(T('돈이 모자란다.', 'Pas assez d’argent.', 'Not enough money.'), {}, 'bad'); } if (key === 'box') { if (ready(k) && k.sim.pay(PLAYER, s.p.hall, FEE(k), 'act.fee')) card(s, k); else k.notice(T('서류가 모자란다.', 'Il manque des pièces.', 'Something is missing.'), {}, 'bad'); } },
  ideas(s, k, who) { const p = k.sim.person(who); if (p.place === s.p.hall && k.me.place === s.p.hall) return [k.ko ? idea('외국인등록 하러 왔어요.', '', 'I’m here to register as a resident.', { act: 'tell', prop: { pred: 'act.register', who: me } }) : idea('', 'Bonjour, je viens pour mon titre de séjour.', 'Hello, I’m here about my residence card.', { act: 'greet' }, { act: 'tell', prop: { pred: 'act.register', who: me } })]; return !k.mine(i => i.type === 'home_proof') && (who === lord(k) || k.view(who).trust >= 0.25) ? [idea('서류에 서명해 주시겠어요?', 'Vous pourriez me signer une attestation de domicile ?', 'Would you sign a paper saying where I live?', { act: 'request', prop: { pred: 'act.sign', who: you, what: thing('item.home_proof') } })] : []; },
};
const price = (k: Kit) => k.won(10000, 800), ready = (k: Kit) => !!k.mine(i => i.type === 'id_photo') && !!k.mine(i => i.type === 'home_proof');
function card(s: Sit, k: Kit): void { for (const t of ['id_photo', 'home_proof', 'letter']) { const i = k.mine(x => x.type === t); if (i) k.sim.use(i.id, PLAYER); } k.sim.make('residence_card', 1, PLAYER, { in: 'person', id: PLAYER }); k.body(PLAYER, { mood: 0.2 }, 'event.papers'); k.finish(s, true, 'card', k.ko ? T('외국인등록증을 받았다', '', 'The residence card is yours') : T('', 'Le titre de séjour est là', 'The residence card is yours')); }
function desk(s: Sit, k: Kit, who: PersonId, grace: number) {
  if (s.d.again && k.now < (s.d.again as number)) return k.reply(who, T('순서가 아직이에요. 앉아서 기다려 주세요.', 'Ce n’est pas encore votre tour. Asseyez-vous, je vous prie.', 'It isn’t your turn yet. Please take a seat.'), {}, [{ act: 'request', prop: { pred: 'act.wait', who: you } }]);
  if (!isOpen(k.sim.place(s.p.hall).hours, k.now)) return k.reply(who, T('오늘 업무는 끝났습니다.', 'Les guichets sont fermés pour aujourd’hui.', 'The counters are closed for today.'), {}, [{ act: 'decline' }]);
  if (grace < -0.3) { s.d.again = k.now + 45 * MINUTE; return k.reply(who, T('번호표를 다시 뽑아 주세요.', 'Reprenez un ticket, s’il vous plaît.', 'Please take a new number.'), {}, [{ act: 'request', prop: { pred: 'act.wait', who: you } }]); }
  const photo = k.mine(i => i.type === 'id_photo'), proof = k.mine(i => i.type === 'home_proof');
  if (!photo && !proof) return k.reply(who, T('사진 한 장하고 거주 확인서가 필요해요.', 'Il me faut une photo et une attestation de domicile.', 'I need a photo and a proof of address.'), {}, [{ act: 'request', prop: { pred: 'act.bring', what: thing('item.id_photo') } }]);
  if (!photo) return k.reply(who, T('사진이 없네요. 역에 사진 부스가 있어요.', 'Il manque la photo. Il y a un photomaton à la gare.', 'The photo is missing. There’s a booth at the station.'), {}, [{ act: 'tell', prop: { pred: 'act.be', what: thing('item.id_photo') } }]);
  if (!proof) return k.reply(who, grace > 0.3 ? T('거주 확인서가 없네요. 집주인이 한 장 써 주시면 됩니다. 저는 여섯 시까지 있어요.', 'Il manque l’attestation de domicile. Un mot signé du propriétaire suffit. Je suis là jusqu’à la fermeture.', 'The proof of address is missing. A signed note from your landlord will do. I’m here until closing.', { ko: '거주 확인서가 없네요. 집주인이 한 장 써 주시면 됩니다. 문 닫을 때까지 있을게요.' }) : T('거주 확인서가 없으면 접수가 안 됩니다.', 'Sans attestation de domicile, je ne peux rien faire.', 'Without a proof of address I can’t do anything.'), {}, [{ act: 'request', prop: { pred: 'act.bring', what: thing('item.home_proof') } }]);
  if (!k.sim.pay(PLAYER, s.p.hall, FEE(k), 'act.fee')) return k.reply(who, T('수수료는 {sum}입니다.', 'Il y a {sum} à régler.', 'There is a fee of {sum}.'), { sum: k.money(FEE(k)) }, [{ act: 'tell', prop: { pred: 'act.cost', money: FEE(k) } }]);
  card(s, k); return k.reply(who, T('다 됐습니다. {city}에 오신 걸 환영합니다.', 'Tout est en règle. Bienvenue à {city}.', 'Everything is in order. Welcome to {city}.'), { city: k.sim.plan.brief.name.text }, [{ act: 'congratulate' }]);
}

// ---------- The law ----------
const FINES: Record<string, [Money, number]> = { 'act.steal': [100000, 13500], 'event.noise': [30000, 6800], 'event.unpaid_bill': [80000, 12000] };
const amount = (k: Kit, what: string): Money => { const f = FINES[what] ?? [30000, 6800]; return k.won(f[0], f[1]); };
export const fine: Kind = {
  id: 'fine', rest: 0,
  holds: s => (s.stage === 'come' || s.stage === 'asked' ? [s.r.officer] : []),
  tick(s, k) {
    const o = s.r.officer; if (s.stage === 'come') { if (k.since(s) > 25 * MINUTE || k.gap(o) > 70) return post(s, k); if (k.approach(o) && k.speak(o, T('잠시만요. {what} {sum}입니다.', 'Bonjour. {what} : ça fait {sum} d’amende.', 'One moment. {what}: that’s a fine of {sum}.'), { what: crime(s.d.what as string), sum: k.money(s.d.sum as number) }, [{ act: 'request', prop: { pred: 'act.pay', who: you, money: s.d.sum as number } }])) { k.stage(s, 'asked'); k.show(s); } }
    else if (s.stage === 'asked' && !k.sim.service('talk').current(PLAYER) && (k.gap(o) > 12 || k.since(s) > 8 * MINUTE)) post(s, k);
  },
  minute(s, k) { if (s.stage === 'post' && s.due && k.now > s.due) { const m = Math.min(k.me.money, Math.round((s.d.sum as number) * 1.5)); k.sim.pay(PLAYER, null, m, 'law.fine'); k.sim.bus.emit('law.fined', { who: PLAYER, money: m, what: s.d.what as ConceptId }); k.finish(s, false, 'taken', T('연체된 범칙금가 빠져나갔다', 'L’amende majorée a été prélevée', 'The fine, now larger, was collected')); } },
  hear(s, k, h) {
    if (h.who.id !== s.r.officer || s.stage !== 'asked') return null; const a = h.act, o = s.r.officer, g = k.grace(h.line.meaning), y = says(a, k);
    if (a.act === 'pay' || (y === 'yes' && (a.act !== 'promise' || k.about(a, 'act.pay'))) || a.act === 'give') { const m = s.d.sum as number; if (!k.sim.pay(PLAYER, null, m, 'law.fine')) { post(s, k); return k.reply(o, T('그럼 고지서로 보내 드리겠습니다.', 'Alors vous recevrez l’avis par courrier.', 'Then you’ll get the notice by post.'), {}, [{ act: 'farewell' }]); } k.sim.bus.emit('law.fined', { who: PLAYER, money: m, what: s.d.what as ConceptId }); k.finish(s, true, 'paid', T('범칙금를 냈다', 'Amende payée', 'Paid the fine')); return k.reply(o, T('확인했습니다. 앞으로 조심하세요.', 'C’est réglé. Faites attention, à l’avenir.', 'That’s settled. Be careful in future.'), {}, [{ act: 'farewell' }]); }
    if (a.act === 'insult' || g < -0.5) { s.d.sum = (s.d.sum as number) * 2; k.sim.service('mind').sway(o, PLAYER, { like: -0.4, respect: -0.3 }, 'act.insult'); return k.reply(o, T('공무 집행 중입니다. 이제 {sum}입니다.', 'Restez poli. Ça fera {sum}, maintenant.', 'Mind your language. It’s {sum} now.'), { sum: k.money(s.d.sum as number) }, [{ act: 'forbid', prop: { pred: 'act.insult' } }]); }
    if (['apologize', 'request', 'tell', 'promise'].includes(a.act)) { const first = k.sits.filter(x => x.kind === 'fine').length === 1; if (first && s.d.what !== 'act.steal' && (g > 0.2 || a.act === 'promise')) { k.finish(s, true, 'warned', T('경고만 받았다', 'Un simple avertissement', 'Let off with a warning')); return k.reply(o, T('이번만 봐드리는 겁니다. 다음엔 안 됩니다.', 'Bon, ça va pour cette fois. Mais pas deux fois.', 'All right, just this once. Not a second time.'), {}, [{ act: 'forgive' }]); } return k.reply(o, T('죄송하다고 해도 범칙금는 내셔야 합니다.', 'Je comprends, mais l’amende reste due.', 'I understand, but the fine still has to be paid.'), {}, [{ act: 'request', prop: { pred: 'act.pay', who: you } }]); }
    return null;
  },
  offers: (s, k, p) => (s.stage === 'post' && p.place && ['police', 'post', 'cityhall'].includes(k.sim.place(p.place).kind) ? [{ key: 'pay', label: T('범칙금 내기', 'Payer l’amende', 'Pay the fine'), at: { ...p.pose }, rank: 6 }] : []),
  did(s, k) { if (k.sim.pay(PLAYER, null, s.d.sum as number, 'law.fine')) { k.sim.bus.emit('law.fined', { who: PLAYER, money: s.d.sum as number, what: s.d.what as ConceptId }); k.finish(s, true, 'paid', T('범칙금를 냈다', 'Amende payée', 'Paid the fine')); } else k.notice(T('돈이 모자란다.', 'Pas assez d’argent.', 'Not enough money.'), {}, 'bad'); },
  ideas: (s, _k, who) => (who === s.r.officer && s.stage === 'asked' ? [idea('죄송합니다. 다시는 안 그럴게요.', 'Je suis désolé, je ne le ferai plus.', 'I’m sorry, I won’t do it again.', { act: 'apologize' }, { act: 'promise', prop: { pred: 'act.do', not: true } }), idea('지금 낼게요.', 'Je paie maintenant.', 'I’ll pay now.', { act: 'pay' })].map(i => ({ ...i, fr: i.fr.replace('Je suis désolé, je', 'Excusez-moi, je') })) : []),
};
const crime = (what: string) => ({ 'act.steal': { ko: '절도로 신고가 들어왔습니다. 벌금', fr: 'Vol', en: 'Theft' }, 'event.noise': { ko: '야간 소란으로 범칙금', fr: 'Tapage nocturne', en: 'Noise at night' }, 'event.unpaid_bill': { ko: '무전취식으로 범칙금', fr: 'Départ sans payer', en: 'Leaving without paying' } })[what] ?? { ko: '경범죄로 범칙금', fr: 'Infraction', en: 'A public offence' };
function post(s: Sit, k: Kit): void { k.stage(s, 'post'); k.show(s); s.due = k.now + 7 * DAY; const p = k.places(['police', 'cityhall'])[0]; k.step(s, 'pay', T('범칙금 {sum} 내기', 'Payer l’amende : {sum}', 'Pay the fine: {sum}'), { sum: k.money(s.d.sum as number) }, p ? { place: p.id } : {}); }
/** Something against the law was done in the open. It only matters if somebody saw. */
export function caught(k: Kit, what: ConceptId, where: Vec3): void {
  if (k.sits.some(s => s.kind === 'fine' && (s.stage === 'come' || s.stage === 'asked'))) return; const seen = k.near(where, 26, k.adult), cop = seen.find(p => p.job?.role.startsWith('job.police')) ?? k.near(where, 110, p => !!p.job?.role.startsWith('job.police'))[0];
  if (!cop) { const w = seen[0]; if (w) k.bark(w.id, T('저기요! 뭐 하시는 거예요?', 'Hé ! Qu’est-ce que vous faites ?', 'Hey! What are you doing?'), {}, [{ act: 'complain', prop: { pred: what } }]); return; }
  if (!seen.length) return; k.begin('fine', T('범칙금', 'Une amende', 'A fine'), {}, { stage: 'come', r: { officer: cop.id }, d: { what, sum: amount(k, what) } });
}

// ---------- Harmless trouble ----------
export interface Prank { key: string; label: Txt }
/** What a restless person could do here. */
export function pranks(k: Kit): Prank[] {
  const p = k.me.pose, out: Prank[] = [{ key: 'sing', label: T('큰 소리로 노래하기', 'Chanter à tue-tête', 'Sing at the top of your voice') }]; if (k.me.place) return out;
  if (doorstep(k)) out.push({ key: 'ring', label: T('초인종 누르고 도망가기', 'Sonner et partir en courant', 'Ring the bell and run') });
  if (k.near(p, 6).length) out.push({ key: 'dance', label: T('갑자기 춤추기', 'Se mettre à danser', 'Break into a dance') });
  if (k.sim.plan.waterAt(p.x + Math.sin(p.yaw) * 5, p.z + Math.cos(p.yaw) * 5)) out.push({ key: 'shout', label: T('물에다 대고 소리치기', 'Crier face à l’eau', 'Shout at the water') }); return out;
}
const doorstep = (k: Kit): Place | null => { for (const d of k.sim.plan.doors.values()) if (d.a === null && dist(d.at, k.me.pose) < 2.4) { const q = k.sim.place(d.b); if (q.kind === 'home' || q.kind === 'stairwell') return q; } return null; };
export function prank(k: Kit, key: string): boolean {
  const night = k.hours >= 22 || k.hours < 6, by = k.near(k.me.pose, 14), hear = k.sim.service('mind');
  if (key === 'ring') { const q = doorstep(k); if (!q) return false; const b = k.sim.plan.buildings.get(q.building!)!, who = k.folk(p => !!p.place && b.places.includes(p.place) && k.adult(p))[0]; if (who) { k.sits.push({ id: `e:${(++k.ids).toString(36)}`, kind: 'bell', at: k.now, stage: 'come', stageAt: k.now, r: { who: who.id }, p: {}, i: {}, d: { door: { ...k.at(q.id) } }, shown: false, state: 'offered', title: k.txt(T('초인종', 'La sonnette', 'The doorbell')), steps: [] }); } k.body(PLAYER, { mood: 0.05 }, 'act.prank'); if (night) k.sim.bus.emit('law.broken', { by: PLAYER, what: 'event.noise', place: null, at: { ...k.me.pose } }); return true; }
  k.me.doing = { act: key === 'dance' ? 'dance' : 'sing', since: k.now, until: k.now + 3 * MINUTE }; k.body(PLAYER, { mood: 0.05 }, 'act.sing');
  if (night && key !== 'dance') { k.sim.bus.emit('law.broken', { by: PLAYER, what: 'event.noise', place: k.me.place, at: { ...k.me.pose } }); if (by[0]) { hear.sway(by[0].id, PLAYER, { like: -0.06, respect: -0.05 }, 'event.noise'); k.bark(by[0].id, T('지금 몇 시인지 아세요?', 'Vous avez vu l’heure ?', 'Do you know what time it is?'), {}, [{ act: 'complain', prop: { pred: 'event.noise' } }]); } }
  else if (by.length) { const w = by[0], fun = w.temper.warm + w.temper.curious > 0; for (const p of by.slice(0, 6)) { const good = p.temper.warm + p.temper.curious > 0; hear.sway(p.id, PLAYER, { known: 0.04, like: good ? 0.03 : -0.02 }, 'act.sing'); if (good) k.body(p.id, { mood: 0.04 }, 'act.sing'); } k.bark(w.id, fun ? T('하하, 멋지네요!', 'Ha ha, bravo !', 'Ha ha, bravo!') : T('…왜 저래.', '… N’importe quoi.', '…What on earth.'), {}, [fun ? { act: 'compliment', what: you } : { act: 'complain', prop: { pred: 'quality.strange' } }]); if (fun && key === 'sing' && k.rng.chance(0.3) && w.money > k.won(1000, 100)) k.sim.pay(w.id, PLAYER, k.won(1000, 100), 'act.tip'); }
  return true;
}
export const bell: Kind = {
  id: 'bell', rest: 0, holds: s => [s.r.who],
  tick(s, k) {
    const who = s.r.who, d = s.d.door as unknown as Vec3; if (s.stage === 'come') { if (!s.d.sent) { s.d.sent = true; k.go(who, d); } if (k.gap(who, d) < 2.5 || k.since(s) > 6 * MINUTE) { k.stage(s, 'look'); const near = k.gap(who) < 6; if (near) { k.speak(who, T('초인종 누르셨어요? 무슨 일이세요?', 'C’est vous qui avez sonné ? Oui ?', 'Was it you who rang? What is it?'), {}, [{ act: 'ask', seek: 'what', prop: { pred: 'act.want', who: you } }]); s.d.met = true; } else k.bark(who, T('누구세요? …아무도 없네.', 'Oui ? … Il n’y a personne.', 'Who is it? …Nobody there.')); } }
    else if (k.since(s) > 3 * MINUTE && !k.sim.service('talk').current(who)) { k.finish(s, true, 'over'); const h = k.home(who); if (h) k.go(who, h); }
  },
};
export { clamp, NO, YES };
