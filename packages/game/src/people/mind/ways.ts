import { dist, shutNow, turn, type LocalText, type Person, type PlaceId, type Sim, type Vec3 } from '../../core';
import { josa } from '../../lang/ko/hangul';

/** Metres a person covers in a real minute on foot. The city clock runs faster, but nobody would say "it's 40 minutes away" of the next street. */
const PACE = 78;
const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const minutesTo = (d: number): number => Math.max(1, Math.round((d * 1.3) / PACE));
/** Where a place is, as somebody in the street would say it: the street, how far, and which way to turn from where the asker is looking. */
export function wayTo(sim: Sim, who: Person, asker: Person, id: PlaceId, at: Vec3, casual: boolean): LocalText {
  const p = sim.place(id), n = p.name, ko = sim.plan.lang === 'ko', b = p.building ? sim.plan.buildings.get(p.building) : undefined; let street: LocalText | null = null; if (b) try { street = sim.service('lore').street(b.street); } catch { street = null; }
  street ??= sim.plan.brief.streets.find(s => s.id === b?.street)?.name ?? sim.plan.brief.quarters.find(q => q.id === p.quarter)?.name ?? null; const y = casual ? '' : '요';
  const shut = shutNow(sim, id, casual), tail = (t: LocalText): LocalText => (shut ? { text: `${t.text} ${ko ? '근데 ' : 'Mais '}${ko ? shut.text : shut.text.replace(/^C’/, 'c’')}`, en: `${t.en} ${shut.en.replace(/^It/, 'But it')}` } : t);
  if (who.place === id) return ko ? { text: casual ? '여기야!' : '여기예요!', en: 'It’s right here!' } : { text: 'Mais c’est ici !', en: 'It’s right here!' };
  const d = dist(at, asker.pose), a = turn(asker.pose.yaw, Math.atan2(at.x - asker.pose.x, at.z - asker.pose.z)), m = minutesTo(d), side = asker.place ? null : Math.abs(a) < 0.6 ? 'on' : Math.abs(a) > 2.4 ? 'back' : a > 0 ? 'left' : 'right';
  const KO = { on: `이쪽으로 쭉 가세요`, back: '뒤쪽으로 가세요', left: '왼쪽으로 가세요', right: '오른쪽으로 가세요' }, KC = { on: '이쪽으로 쭉 가', back: '뒤쪽으로 가', left: '왼쪽으로 가', right: '오른쪽으로 가' }, FR = { on: 'C’est tout droit', back: 'C’est derrière vous', left: 'C’est sur votre gauche', right: 'C’est sur votre droite' }, EN = { on: 'Go straight on', back: 'It’s behind you', left: 'It’s to your left', right: 'It’s to your right' };
  if (ko) { const t = `${josa(n.text, '은')} ${street ? `${street.text}에 있어${y}` : `저쪽에 있어${y}`}.`, far = d < 35 ? `바로 저기예요`.replace('예요', casual ? '야' : '예요') : `걸어서 ${m}분쯤 걸려${y}`; return tail({ text: `${t} ${far}.${side ? ` ${(casual ? KC : KO)[side]}.` : ''}`, en: `${up(n.en)} is on ${street?.en ?? 'that side'}. ${d < 35 ? 'It’s just there.' : `About ${m} minute${m > 1 ? 's' : ''} on foot.`}${side ? ` ${EN[side]}.` : ''}` }); }
  const s = street ? street.text.replace(/^(Rue|Avenue|Quai|Place|Boulevard|Chemin|Impasse|Ruelle|Allée|Cours|Passage|Montée|Escalier|Route|Sentier)/, x => x.toLowerCase()) : 'par là', on = /^(rue|ruelle|impasse|allée|montée)/.test(s) ? s : s, way = side ? (casual ? FR[side].replace('derrière vous', 'derrière toi').replace('votre', 'ta') : FR[side]) : null;
  return tail({ text: `${n.text.charAt(0).toUpperCase()}${n.text.slice(1)} ? C’est ${on}, ${d < 35 ? 'juste là' : `à ${m === 1 ? 'une minute' : `${m} minutes`} à pied`}.${way ? ` ${way}.` : ''}`, en: `${up(n.en)}? It’s on ${street?.en ?? 'that side'}, ${d < 35 ? 'just there' : `${m === 1 ? 'a minute' : `${m} minutes`} away on foot`}.${side ? ` ${EN[side]}.` : ''}` });
}
