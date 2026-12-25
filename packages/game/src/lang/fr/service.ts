import { dateOf, whole, type GameTime, type LanguageService, type Meaning, type SpeakContext, type Sim } from '../../core';
import { Lexicon, type Noun } from './lexicon';
import { euros } from './morph';
import { nextPieces } from './next';
import { parse } from './parse';
import { aloud, Speaker } from './say';
import { respell } from './sound';
import { tokenize } from './tokens';

/** What French offers beyond the shared contract. sim.service('fr') carries these too; test for them before use. */
export interface FrenchExtras {
  /** English of any meaning, the player's own included. */
  english(m: Meaning, ctx: SpeakContext): string;
  /** The way a French person would say what was meant: for a gentle correction. */
  better(m: Meaning, ctx: SpeakContext): string;
  /** A line as it is read out: sums and hours in words. For the speech voice. */
  aloud(text: string): string;
  /** How many words it knows. */
  size(): number;
}
const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
/** ', si vous en avez', at the end of an order: polite, and nothing to answer. */
const IFANY = /,?\s+(?:si (?:vous|tu) (?:en )?(?:avez|as)|s['’]il (?:y|vous|t['’]?) ?en (?:a|reste))(?: encore)?\s*([.!?]?\s*)$/i;
/** At a counter, 'et une boîte de sardines' goes on with the order. */
const plainer = (t: string, shop: boolean): string => { if (/^\s*(non,? )?(merci,? )?rien( pour moi| d['’]autre)?( ?,? merci)?[ .!]*$/i.test(t)) return 'Non, merci'; const s = IFANY.test(t) ? t.replace(IFANY, '$1') : t; return shop ? s.replace(/^\s*(?:et|puis|et puis|et aussi|alors|euh|bon)[ ,…]+(?=(?:un|une|des|du|de la|deux|trois|quatre|cinq|six|dix|\d+)\s)/i, '') : s; };
const LOST: Meaning = { acts: [], manner: { level: 'unmarked', courtesy: 0, warmth: 0 }, clarity: 0, slips: [], lost: [] };

export function french(sim?: Sim): LanguageService & FrenchExtras {
  const lx = new Lexicon(sim), sp = new Speaker(lx, sim), fresh = () => lx.refresh();
  return {
    lang: 'fr',
    parse(text, ctx) { fresh(); try { return parse(lx, plainer(text, !!ctx.place?.sells.length), ctx); } catch (e) { if (typeof process !== 'undefined' && process.env?.VITEST) throw e; return { ...LOST, lost: [text] }; } },
    say(m, ctx) { fresh(); const { text, en } = whole(m, x => { const [text, en] = sp.say(x, ctx); return { text, en }; }, { text: 'Oh, vous savez…'.replace('vous savez', ctx.speech === 'casual' ? 'tu sais' : 'vous savez'), en: 'Oh, you know…' }, ctx.speaker.id === 'p:player'); return { text, tokens: tokenize(lx, text), en }; },
    tokens(text) { fresh(); return tokenize(lx, text); },
    words(c) { fresh(); return lx.words(c).map(e => ({ lemma: e.lemma, en: e.en, say: respell(e.lemma), ...((e as Noun).check ? { check: (e as Noun).check } : {}) })); },
    next(partial, ctx, known) { fresh(); return nextPieces(lx, partial, ctx, known, !!ctx.listener && ctx.before.some(l => l.by === ctx.speaker.id && l.meaning.manner.level === 'casual')); },
    money: euros,
    clock(t: GameTime) { const d = dateOf(t); return `${d.hour} h ${String(d.minute).padStart(2, '0')}`; },
    date(t: GameTime) { const d = dateOf(t, 'clervanne'); return `${DAYS[d.weekday]} ${d.date === 1 ? '1er' : d.date} ${MONTHS[d.month - 1]}`; },
    english(m, ctx) { fresh(); return sp.say(m, ctx)[1]; }, better(m, ctx) { fresh(); return sp.say(m, { ...ctx, simple: true })[0]; }, aloud, size: () => lx.size,
  };
}
