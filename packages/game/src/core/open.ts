import type { LocalText } from './contracts/base';
import type { PlaceId } from './contracts/base';
import type { Sim } from './sim';
import { DAY, dateOf, HOUR, isOpen } from './time';

/** The next moment these hours let anybody in, within a week. */
export function opensAt(hours: ([number, number] | null)[] | undefined, t: number): number | null {
  if (!hours) return null; const d0 = Math.floor(t / DAY);
  for (let k = 0; k < 8; k++) { const h = hours[(((d0 + k) % 7) + 7) % 7]; if (h) { const at = (d0 + k) * DAY + h[0] * HOUR; if (at > t) return at; } } return null;
}
const KO = ['월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일'], FR = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
// NATIVE: opening hours said aloud, ko and fr.
/** What somebody would tell you about a shop that is shut: "아직 문 안 열었어요. 9시에 열어요." Null while it is open. */
export function shutNow(sim: Sim, id: PlaceId, casual = false): LocalText | null {
  const p = sim.place(id); if (!p.hours || isOpen(p.hours, sim.now)) return null; const at = opensAt(p.hours, sim.now), ko = sim.plan.lang === 'ko', y = casual ? '' : '요';
  if (at === null) return ko ? { text: casual ? '문 닫은 가게야.' : '문 닫은 가게예요.', en: 'It has closed down.' } : { text: 'C’est fermé, il n’y a plus personne.', en: 'It’s closed, there’s nobody there any more.' };
  const d = dateOf(at), days = Math.floor(at / DAY) - Math.floor(sim.now / DAY), half = d.minute >= 25, h12 = d.hour % 12 || 12, soon = days === 0;
  const hk = `${soon ? (d.hour >= 12 && dateOf(sim.now).hour < 12 ? '오후 ' : '') : d.hour < 12 ? '오전 ' : '오후 '}${h12}시${half ? ' 반' : ''}`, hf = `${d.hour === 12 ? 'midi' : `${d.hour} h`}${half ? (d.hour === 12 ? ' et demi' : ' 30') : ''}`, he = `${h12}${half ? ':30' : ''}${d.hour < 12 ? ' a.m.' : d.hour === 12 && !half ? ' noon' : ' p.m.'}`.replace('12 noon', 'noon');
  if (ko) return { text: `${soon ? `아직 문 안 열었어${y}` : `지금은 문 닫았어${y}`}. ${soon ? '' : days === 1 ? '내일 ' : `${KO[d.weekday]} `}${hk}에 열어${y}.`, en: `${soon ? 'It isn’t open yet' : 'It’s closed now'}. It opens ${soon ? '' : days === 1 ? 'tomorrow ' : `on ${EN[d.weekday]} `}at ${he}.`.replace(/\.\.$/, '.') };
  return { text: `C’est ${soon ? 'encore ' : ''}fermé. Ça ouvre ${soon ? '' : days === 1 ? 'demain ' : `${FR[d.weekday]} `}à ${hf}.`, en: `It’s ${soon ? 'still ' : ''}closed. It opens ${soon ? '' : days === 1 ? 'tomorrow ' : `on ${EN[d.weekday]} `}at ${he}.`.replace(/\.\.$/, '.') };
}
/** Why a door does not give: the hours, a keeper who has stepped out, or somebody's home. */
export function lockedNote(sim: Sim, id: PlaceId): LocalText {
  const p = sim.place(id), ko = sim.plan.lang === 'ko', shut = shutNow(sim, id); if (shut) return shut;
  if (p.kind === 'home' || !p.hours) return ko ? { text: '문이 잠겨 있어요.', en: 'The door is locked.' } : { text: 'La porte est fermée à clé.', en: 'The door is locked.' };
  return ko ? { text: '“잠시 자리를 비웁니다. 금방 돌아올게요.”', en: 'A note on the door: “Back in a moment.”' } : { text: '« Je reviens dans un instant. »', en: 'A note on the door: “Back in a moment.”' };
}
