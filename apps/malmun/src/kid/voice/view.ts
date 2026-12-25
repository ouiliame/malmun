import type { CitySound } from '../../look/sound/index';
import { kidView, type Ear, type Said } from '../contract';
import { makeEars } from './ears';
import { makeWords } from './written';
import { makeTalk } from './talk';
import { makeWorld } from './world';

declare module '../../core/contracts/view' { interface ViewServices { voice: VoiceView } }
/** Whose voices are used: the browser's Korean ones, the ones worked out here, or none. */
export type VoiceMode = 'real' | 'made' | 'off';
export interface VoiceView {
  /** Reads or sets it; kept between visits. */ mode(m?: VoiceMode): VoiceMode; /** Those this browser can do. */ modes(): VoiceMode[];
  /** Who is speaking at this moment, how open the mouth is, and the letter of the line they have come to. */ now(who: Ear): { said: Said | null; at: number; open: number } | null;
  /** Sound words in the picture. */ written(on?: boolean): boolean;
}
/** Everything a child hears. It takes the place of the city's own sound, which was mixed for a grown-up walking alone. */
export default kidView({ id: 'kid.voice', setup(v) {
  const ears = makeEars(), words = makeWords(v), city = v.service('sound') as CitySound, talk = makeTalk(v, ears, words), world = makeWorld(v, ears, words, talk);
  Object.assign(city, { play: world.play, volume: (x?: number) => ears.volume(x), muted: (x?: boolean) => ears.muted(x), thunder: world.thunder, listen: world.listen } satisfies Partial<CitySound>); v.provide('voice', { mode: talk.mode, modes: talk.modes, now: talk.now, written: words.on });
} });
