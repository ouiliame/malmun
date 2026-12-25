import type { ConceptId, DoorId, GameTime, ItemId, Lang, Money, PersonId, PlaceId } from './base';

/** What an utterance does, whichever language it was said in. ko and fr parse into this and speak from it.
 *  A mistake that changes the meaning changes the Meaning: "넷" for two is qty 4, and four arrive. */
export interface Meaning {
  /** In spoken order. "Hello, two coffees please" is greet then order. Empty when nothing was understood. */
  acts: Act[];
  manner: Manner;
  /** 0..1: how sure a patient native listener would be. Below 0.35 the listener asks again. */
  clarity: number;
  /** Slips worth knowing about. They colour the reply or a hint; they never block it. */
  slips: Slip[];
  /** Words nobody could make sense of. */
  lost: string[];
  /** The exact words, when a line has its own wording. The acts still say what it does. */
  aloud?: { text: string; en: string };
}

export interface Manner {
  /** ko: banmal = casual, haeyo = polite, hasipsio = formal. fr: tu = casual, vous = polite, vous with full courtesy = formal. */
  level: 'casual' | 'polite' | 'formal' | 'unmarked';
  /** How the listener was addressed: 'tu', 'vous', '사장님', 'madame', a name. */
  address?: string;
  /** -1 rude .. 1 gracious: please, softeners, honorifics against bare commands and insults. */
  courtesy: number;
  /** -1 cold or angry .. 1 affectionate. */
  warmth: number;
  /** Spoken aloud with speech recognition. */
  spoken?: boolean;
}
export interface Slip { kind: 'word' | 'ending' | 'particle' | 'gender' | 'agreement' | 'register' | 'counter' | 'number' | 'order' | 'spelling'; got: string; better: string; /** English, one short sentence. */ note: string }

/** Someone or something talked about. */
export type Ref =
  | { ref: 'me' } | { ref: 'you' } | { ref: 'us' }
  | { ref: 'person'; id: PersonId } | { ref: 'place'; id: PlaceId } | { ref: 'item'; id: ItemId } | { ref: 'door'; id: DoorId }
  /** Not resolved to one entity: "a bakery", "my mother", "that". */
  | { ref: 'kind'; concept: ConceptId; of?: Ref; /** Pointed at: this, that. */ near?: 'here' | 'there'; name?: string }
  | { ref: 'unknown'; text: string };
export interface Amount { n: number; /** Counter or measure as a concept: 'number.portion', 'number.bottle', 'number.kg'. */ unit?: ConceptId; vague?: 'some' | 'many' | 'few' | 'all' }
export interface Line { what: Ref; qty: Amount; /** 'quality.spicy' with not: true is "not spicy". */ mods: { concept: ConceptId; not?: boolean }[] }
export interface When { at?: GameTime; from?: GameTime; to?: GameTime; /** Not pinned to a clock: 'time.now' 'time.tomorrow' 'time.weekend' 'time.every_day'. */ concept?: ConceptId }

/** A claim about the world. act.eat { who: me, what: food.bread }, quality.expensive { who: this }, family.parent { who: you, what: her }. */
export interface Prop {
  pred: ConceptId;
  who?: Ref; what?: Ref; to?: Ref; where?: Ref; with?: Ref; when?: When; amount?: Amount; money?: Money;
  not?: boolean; tense?: 'past' | 'now' | 'future' | 'habit';
  mode?: 'can' | 'must' | 'want' | 'may' | 'like' | 'if';
  because?: Prop;
}

export type Act =
  // contact
  | { act: 'greet'; time?: ConceptId } | { act: 'farewell'; until?: When } | { act: 'call' /* 저기요, excusez-moi */ }
  | { act: 'introduce'; who: Ref; name?: string; from?: string; job?: ConceptId } | { act: 'thank'; for?: Prop } | { act: 'apologize'; for?: Prop } | { act: 'forgive' }
  // yes, no, and repairing talk
  | { act: 'yes' } | { act: 'no' } | { act: 'dont_know' }
  | { act: 'repair'; want: 'repeat' | 'slower' | 'meaning' | 'english' | 'spelling' | 'correct'; of?: string }
  // trade
  | { act: 'order'; lines: Line[]; how?: 'here' | 'takeaway' | 'delivery' } | { act: 'cancel'; lines?: Line[] }
  | { act: 'ask_price'; what?: Ref; qty?: Amount } | { act: 'haggle'; what?: Ref; offer?: Money; less?: boolean }
  | { act: 'pay'; by?: 'cash' | 'card' | 'phone'; money?: Money; split?: boolean } | { act: 'ask_bill' }
  | { act: 'sell'; lines: Line[]; money?: Money } | { act: 'return_goods'; lines: Line[]; why?: Prop }
  // information
  | { act: 'tell'; prop: Prop } | { act: 'ask'; prop: Prop; /** Missing slot; absent for a yes/no question. */ seek?: 'who' | 'what' | 'where' | 'when' | 'why' | 'how' | 'how_many' | 'which' | 'to' | 'with' }
  // getting things done
  | { act: 'request'; prop: Prop } | { act: 'offer'; prop: Prop } | { act: 'give'; what: Ref; qty?: Amount } | { act: 'invite'; prop: Prop } | { act: 'promise'; prop: Prop } | { act: 'forbid'; prop: Prop }
  | { act: 'accept'; prop?: Prop } | { act: 'decline'; prop?: Prop; why?: Prop }
  // home, work, trouble
  | { act: 'rent'; what?: Ref; months?: number; money?: Money; /** Key money or guarantee. */ deposit?: Money }
  | { act: 'apply'; job?: ConceptId; at?: Ref } | { act: 'resign' } | { act: 'hire'; job: ConceptId; wage?: Money }
  | { act: 'report'; prop: Prop } | { act: 'help_me'; with?: Prop }
  // feeling
  | { act: 'compliment'; what: Ref; quality?: ConceptId } | { act: 'complain'; prop: Prop } | { act: 'insult'; what?: Ref } | { act: 'tease' } | { act: 'joke' }
  | { act: 'comfort' } | { act: 'congratulate'; for?: Prop } | { act: 'condole' } | { act: 'wish'; what: ConceptId }
  | { act: 'flirt' } | { act: 'love' } | { act: 'ask_out'; prop?: Prop } | { act: 'propose' } | { act: 'break_up' };
export type ActKind = Act['act'];
export type ActOf<K extends ActKind> = Extract<Act, { act: K }>;

/** One line of speech as the world receives it. */
export interface Utterance {
  id: number; at: GameTime; lang: Lang; by: PersonId; to: PersonId[]; place: PlaceId | null;
  text: string; meaning: Meaning; tokens: Token[]; /** English of the whole line, for help. */ en: string;
}
/** A word on screen. Every line of speech and every sign breaks into these, for help and for word tracking. */
export interface Token { text: string; /** Dictionary form; absent for punctuation and names. */ lemma?: string; en?: string; say?: string; note?: string; check?: string }
