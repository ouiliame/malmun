/** French word forms: conjugation, gender, plural, elision, numbers. Pure functions, no lexicon. */
export type Tense = 'pres' | 'impf' | 'fut' | 'cond' | 'subj' | 'imp';
/** 0 je, 1 tu, 2 il/elle/on, 3 nous, 4 vous, 5 ils/elles */
export type Who = 0 | 1 | 2 | 3 | 4 | 5;

export const fold = (s: string): string => s.toLowerCase().replace(/[’‘`´]/g, "'").replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const vowel = (s: string): boolean => /^[aeiouyh]/.test(fold(s)) && !/^(y(?!eux)[aeo]|onz|oui|huit|haut|haric|honte|hors|hero|hockey|halles|hamburger|handicap|homard|hibou|holland)/.test(fold(s));

/** Present (6) | past participle | future stem | subjunctive je,nous stems | imperfect stem if odd | imperative tu,nous,vous if odd */
const IRREGULAR: Record<string, string> = {
  être: 'suis es est sommes êtes sont|été|ser|soi soy|ét|sois soyons soyez', avoir: 'ai as a avons avez ont|eu|aur|ai ay||aie ayons ayez',
  aller: 'vais vas va allons allez vont|allé|ir|aill all||va allons allez', faire: 'fais fais fait faisons faites font|fait|fer|fass fass', dire: 'dis dis dit disons dites disent|dit|dir|dis dis',
  pouvoir: 'peux peux peut pouvons pouvez peuvent|pu|pourr|puiss puiss', vouloir: 'veux veux veut voulons voulez veulent|voulu|voudr|veuill voul||veuille voulons veuillez', devoir: 'dois dois doit devons devez doivent|dû|devr|doiv dev',
  savoir: 'sais sais sait savons savez savent|su|saur|sach sach||sache sachons sachez', voir: 'vois vois voit voyons voyez voient|vu|verr|voi voy', croire: 'crois crois croit croyons croyez croient|cru|croir|croi croy',
  venir: 'viens viens vient venons venez viennent|venu|viendr|vienn ven', prendre: 'prends prends prend prenons prenez prennent|pris|prendr|prenn pren', mettre: 'mets mets met mettons mettez mettent|mis|mettr|mett mett',
  boire: 'bois bois boit buvons buvez boivent|bu|boir|boiv buv', lire: 'lis lis lit lisons lisez lisent|lu|lir|lis lis', écrire: 'écris écris écrit écrivons écrivez écrivent|écrit|écrir|écriv écriv', vivre: 'vis vis vit vivons vivez vivent|vécu|vivr|viv viv',
  suivre: 'suis suis suit suivons suivez suivent|suivi|suivr|suiv suiv', connaître: 'connais connais connaît connaissons connaissez connaissent|connu|connaîtr|connaiss connaiss', naître: 'nais nais naît naissons naissez naissent|né|naîtr|naiss naiss',
  partir: 'pars pars part partons partez partent|parti|partir|part part', sortir: 'sors sors sort sortons sortez sortent|sorti|sortir|sort sort', dormir: 'dors dors dort dormons dormez dorment|dormi|dormir|dorm dorm', sentir: 'sens sens sent sentons sentez sentent|senti|sentir|sent sent', servir: 'sers sers sert servons servez servent|servi|servir|serv serv',
  ouvrir: 'ouvre ouvres ouvre ouvrons ouvrez ouvrent|ouvert|ouvrir|ouvr ouvr||ouvre ouvrons ouvrez', offrir: 'offre offres offre offrons offrez offrent|offert|offrir|offr offr||offre offrons offrez', courir: 'cours cours court courons courez courent|couru|courr|cour cour', mourir: 'meurs meurs meurt mourons mourez meurent|mort|mourr|meur mour',
  recevoir: 'reçois reçois reçoit recevons recevez reçoivent|reçu|recevr|reçoiv recev', falloir: '- - faut - - -|fallu|faudr|faill -|fall', pleuvoir: '- - pleut - - -|plu|pleuvr|pleuv -|pleuv', conduire: 'conduis conduis conduit conduisons conduisez conduisent|conduit|conduir|conduis conduis',
  disparaître: 'disparais disparais disparaît disparaissons disparaissez disparaissent|disparu|disparaîtr|disparaiss disparaiss', rire: 'ris ris rit rions riez rient|ri|rir|ri ri', plaire: 'plais plais plaît plaisons plaisez plaisent|plu|plair|plais plais', asseoir: 'assieds assieds assied asseyons asseyez asseyent|assis|assiér|assey assey', peindre: 'peins peins peint peignons peignez peignent|peint|peindr|peign peign',
  plaindre: 'plains plains plaint plaignons plaignez plaignent|plaint|plaindr|plaign plaign', battre: 'bats bats bat battons battez battent|battu|battr|batt batt', envoyer: 'envoie envoies envoie envoyons envoyez envoient|envoyé|enverr|envoi envoy||envoie envoyons envoyez', fuir: 'fuis fuis fuit fuyons fuyez fuient|fui|fuir|fui fuy',
  coudre: 'couds couds coud cousons cousez cousent|cousu|coudr|cous cous', rompre: 'romps romps rompt rompons rompez rompent|rompu|rompr|romp romp', interrompre: 'interromps interromps interrompt interrompons interrompez interrompent|interrompu|interrompr|interromp interromp', suffire: 'suffis suffis suffit suffisons suffisez suffisent|suffi|suffir|suffis suffis',
};
/** verb -> [model, letters to swap] : tenir follows venir. */
const LIKE: Record<string, string> = { devenir: 'venir', revenir: 'venir', souvenir: 'venir', apprendre: 'prendre', comprendre: 'prendre', promettre: 'mettre', permettre: 'mettre', reconnaître: 'connaître', mentir: 'sentir', ressentir: 'sentir', construire: 'conduire', cuire: 'conduire', traduire: 'conduire', sourire: 'rire', éteindre: 'peindre', interdire: 'dire', surprendre: 'prendre', inscrire: 'écrire', reprendre: 'prendre', découvrir: 'ouvrir' };
const TAIL: Record<string, [string, string]> = { mentir: ['s', 'm'], construire: ['conduire', 'construire'], cuire: ['conduire', 'cuire'], traduire: ['conduire', 'traduire'], éteindre: ['p', 'ét'], découvrir: ['', 'déc'], inscrire: ['é', 'ins'] };

const cache = new Map<string, Paradigm>();
export interface Paradigm { inf: string; pres: string[]; pp: string; fut: string; subj: [string, string]; impf: string; imp: [string, string, string]; prp: string }
export function paradigm(inf: string): Paradigm {
  const hit = cache.get(inf); if (hit) return hit;
  let p: Paradigm; const model = LIKE[inf], spec = IRREGULAR[inf];
  if (model) {
    const m = paradigm(model), t = TAIL[inf]; let swap: (s: string) => string;
    if (inf === 'mentir') swap = s => 'm' + s.slice(1); else if (t && t[0] === 'conduire') { const a = 'condui', b = inf.slice(0, -2); swap = s => (s.startsWith(a) ? b + s.slice(a.length) : s); } else if (inf === 'inscrire') swap = s => 'ins' + s.slice(1); else if (inf === 'éteindre') swap = s => 'ét' + s.slice(1); else { const pre = inf.slice(0, inf.length - model.length); swap = s => pre + s; }
    p = { inf, pres: m.pres.map(swap), pp: swap(m.pp), fut: swap(m.fut), subj: [swap(m.subj[0]), swap(m.subj[1])], impf: swap(m.impf), imp: [swap(m.imp[0]), swap(m.imp[1]), swap(m.imp[2])], prp: swap(m.prp) };
    if (inf === 'interdire') { p.pres[4] = 'interdisez'; p.imp[2] = 'interdisez'; }
  } else if (spec) {
    const [pr, pp, fut, sj, im, ip] = spec.split('|'), pres = pr.split(' ').map(x => (x === '-' ? '' : x)), s = sj.split(' '), stem = im || pres[3].replace(/ons$/, '');
    p = { inf, pres, pp, fut, subj: [s[0], s[1]], impf: stem, imp: (ip ? ip.split(' ') : [pres[1], pres[3], pres[4]]) as [string, string, string], prp: inf === 'être' ? 'étant' : inf === 'avoir' ? 'ayant' : inf === 'savoir' ? 'sachant' : `${stem}ant` };
  } else if (inf.endsWith('er')) {
    const r = inf.slice(0, -2); let strong = r, futr = inf, soft = r;
    if (r.endsWith('g')) soft = `${r}e`; else if (r.endsWith('c')) soft = `${r.slice(0, -1)}ç`;
    if (/(oy|uy)$/.test(r) || /ay$/.test(r)) { strong = `${r.slice(0, -1)}i`; futr = `${strong}er`; }
    else if (/^(appel|rappel|épel|jet|rejet)$/.test(r)) { strong = r + r.slice(-1); futr = `${strong}er`; }
    else if (/e[lmnprstv]$/.test(r) && !/(ê|é|è)[a-z]$/.test(r)) { strong = `${r.slice(0, -2)}è${r.slice(-1)}`; futr = `${strong}er`; }
    else { const m = /^(.*)é([a-zç]{1,2})$/.exec(r); if (m) strong = `${m[1]}è${m[2]}`; }
    p = { inf, pres: [`${strong}e`, `${strong}es`, `${strong}e`, `${soft}ons`, `${r}ez`, `${strong}ent`], pp: `${r}é`, fut: futr, subj: [strong, r], impf: soft, imp: [`${strong}e`, `${soft}ons`, `${r}ez`], prp: `${soft}ant` };
  } else if (inf.endsWith('ir')) { const r = inf.slice(0, -2); p = { inf, pres: [`${r}is`, `${r}is`, `${r}it`, `${r}issons`, `${r}issez`, `${r}issent`], pp: `${r}i`, fut: inf, subj: [`${r}iss`, `${r}iss`], impf: `${r}iss`, imp: [`${r}is`, `${r}issons`, `${r}issez`], prp: `${r}issant` }; }
  else { const r = inf.slice(0, -2); p = { inf, pres: [`${r}s`, `${r}s`, r, `${r}ons`, `${r}ez`, `${r}ent`], pp: `${r}u`, fut: inf.slice(0, -1), subj: [r, r], impf: r, imp: [`${r}s`, `${r}ons`, `${r}ez`], prp: `${r}ant` }; }
  cache.set(inf, p); return p;
}
const IMPF = ['ais', 'ais', 'ait', 'ions', 'iez', 'aient'], FUT = ['ai', 'as', 'a', 'ons', 'ez', 'ont'], SUBJ = ['e', 'es', 'e', 'ions', 'iez', 'ent'];
/** One simple form of a bare infinitive (no se). Imperative: who is 1, 3 or 4. '' when the form does not exist. */
export function form(inf: string, t: Tense, w: Who): string {
  const p = paradigm(inf); if (t === 'pres') return p.pres[w];
  if (inf === 'falloir' || inf === 'pleuvoir') { if (w !== 2) return ''; }
  if (t === 'impf') { let s = p.impf; if ((w === 3 || w === 4) && /(ge|ç)$/.test(s) && inf.endsWith('er')) s = inf.slice(0, -2); return s + IMPF[w]; }
  if (t === 'fut') return p.fut + FUT[w]; if (t === 'cond') return p.fut + IMPF[w];
  if (t === 'imp') return w === 1 ? p.imp[0] : w === 3 ? p.imp[1] : w === 4 ? p.imp[2] : '';
  if (inf === 'être') return ['sois', 'sois', 'soit', 'soyons', 'soyez', 'soient'][w]; if (inf === 'avoir') return ['aie', 'aies', 'ait', 'ayons', 'ayez', 'aient'][w];
  const s = w === 3 || w === 4 ? p.subj[1] : p.subj[0]; if (/^(faire|pouvoir|savoir)$/.test(inf)) return s + SUBJ[w]; return s + SUBJ[w];
}
const ETRE = new Set('aller venir arriver partir sortir entrer rentrer monter descendre naître mourir rester tomber retourner devenir revenir'.split(' '));
export const takesEtre = (inf: string): boolean => /^(se |s’|s')/.test(inf) || ETRE.has(inf);
export const bare = (lemma: string): string => lemma.replace(/^(se |s’|s')/, '').split(' ')[0];

// ---------- joining words ----------
/** Closes up elisions and contractions over a spaced string: "je ai" j’ai, "de le" du, "si il" s’il. */
export function join(s: string): string {
  let t = ` ${s.replace(/\s+/g, ' ').trim()} `;
  t = t.replace(/ (de) les? (?=\S)/g, (m, _d, i: number) => { const rest = t.slice(i + m.length); return m.endsWith('les ') ? ' des ' : vowel(rest) ? m : ' du '; }).replace(/ (à) les? (?=\S)/g, (m, _d, i: number) => { const rest = t.slice(i + m.length); return m.endsWith('les ') ? ' aux ' : vowel(rest) ? m : ' au '; });
  t = t.replace(/(?<=([ -]))(je|me|te|se|le|la|de|ne|que|ce|jusque|lorsque|puisque|parce que) (?=\S)/gi, (m, a: string, w: string, i: number) => {
    const rest = t.slice(i + m.length), next = fold(rest); if (!vowel(rest)) return m; if (/^ce$/i.test(w) && !/^(est|etait|etaient|en )/.test(next)) return m; if (/^(la|le)$/i.test(w) && /^(y|et|ou|a|est|as|avec) /.test(next) && !/^(y|a|as) /.test(next)) return m; if (/^je$/i.test(w) && a === '-') return m;
    return `${w.slice(0, -1)}’`; });
  t = t.replace(/ (si) (?=ils? )/gi, (_m, w: string) => ` ${w[0]}’`);
  return t.trim().replace(/ ([,.…)])/g, '$1').replace(/ ([?!;:»])/g, '\u202f$1').replace(/’ /g, '’');
}
export const cap = (s: string): string => s.replace(/^([^\p{L}\d]*)(\p{L})/u, (_m, a: string, b: string) => a + b.toUpperCase());

export function plural(w: string): string {
  const parts = w.split(' '); if (parts.length > 1) { const rest = parts.slice(1), adj = /^(vert|verte|rouge|blanc|chaud|public|solaire|allongé|petit|crème|complet|complète|entier|entière|gazeuse|composée|bancaire|postale|médical|immobilier|immobilière)$/; const stop = rest.findIndex(x => /^(à|au|aux|de|du|des|en|sans|avec|et|la|le)$|^[dl]’/.test(x)), looks = /(é|ée|ain|aine|ois|oise|ant|ante|if|ive|al|ale|euse|ette|ien|ienne|elle|ère)$/; return [plural(parts[0]), ...rest.map((x, i) => ((stop < 0 || i < stop) && x !== 'crème' && (adj.test(x) || looks.test(x)) ? plural(x) : x))].join(' '); }
  const odd: Record<string, string> = { œil: 'yeux', monsieur: 'messieurs', madame: 'mesdames', travail: 'travaux', bijou: 'bijoux', genou: 'genoux', chou: 'choux', pneu: 'pneus', bleu: 'bleus', festival: 'festivals', bal: 'bals', 'croque-monsieur': 'croque-monsieur', 'jambon-beurre': 'jambon-beurre', 'steak-frites': 'steaks-frites', 'chou-fleur': 'choux-fleurs', 'arc-en-ciel': 'arcs-en-ciel', 'après-midi': 'après-midi', 'rez-de-chaussée': 'rez-de-chaussée', 'rendez-vous': 'rendez-vous', 'petit-déjeuner': 'petits-déjeuners', 'demi-baguette': 'demi-baguettes', 'pique-nique': 'pique-niques', 'grand-mère': 'grands-mères', 'grand-père': 'grands-pères', 'petit-fils': 'petits-fils', 'petite-fille': 'petites-filles', 'beau-père': 'beaux-pères', 'belle-mère': 'belles-mères', 'beau-frère': 'beaux-frères', 'belle-sœur': 'belles-sœurs', 'centre-ville': 'centres-villes', 'station-service': 'stations-service', 'lave-linge': 'lave-linge', bail: 'baux', marron: 'marron', super: 'super', sympa: 'sympas', chouette: 'chouettes' };
  if (odd[w]) return odd[w]; if (/[sxz]$/.test(w)) return w; if (/(eau|au|eu)$/.test(w)) return `${w}x`; if (/al$/.test(w)) return `${w.slice(0, -2)}aux`; return `${w}s`;
}
export function feminine(m: string): string { if (/e$/.test(m)) return m; if (/(ien|on|el)$/.test(m)) return `${m}${m.slice(-1)}e`; if (/er$/.test(m)) return `${m.slice(0, -2)}ère`; if (/eur$/.test(m) && m !== 'meilleur') return `${m.slice(0, -1)}se`; if (/eux$/.test(m)) return `${m.slice(0, -1)}se`; if (/f$/.test(m)) return `${m.slice(0, -1)}ve`; if (/al$/.test(m)) return `${m}e`; if (/^(super|sympa|marron|à point|en colère)$/.test(m)) return m; return `${m}e`; }

// ---------- numbers ----------
const ONES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize'], TENS = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];
export function words(n: number, fem = false): string {
  if (n === 1 && fem) return 'une'; if (n < 17) return ONES[n]; if (n < 20) return `dix-${ONES[n - 10]}`;
  if (n < 100) { const t = Math.floor(n / 10), r = t === 7 || t === 9 ? n - (t - 1) * 10 : n % 10, b = TENS[t]; if (!r) return t === 8 ? 'quatre-vingts' : b; if ((r === 1 || (r === 11 && t === 7)) && t < 8) return `${b} et ${r === 1 && fem ? 'une' : ONES[r]}`; return `${b}-${r === 1 && fem ? 'une' : words(r)}`; }
  if (n < 1000) { const h = Math.floor(n / 100), r = n % 100; return `${h > 1 ? `${ONES[h]} ` : ''}cent${h > 1 && !r ? 's' : ''}${r ? ` ${words(r, fem)}` : ''}`; }
  const k = Math.floor(n / 1000), r = n % 1000; return `${k > 1 ? `${words(k)} ` : ''}mille${r ? ` ${words(r, fem)}` : ''}`;
}
const VALUE = new Map<string, number>(); for (let i = 0; i <= 16; i++) VALUE.set(fold(ONES[i]), i); for (const [w, n] of [['une', 1], ['vingt', 20], ['vingts', 20], ['trente', 30], ['quarante', 40], ['cinquante', 50], ['soixante', 60], ['septante', 70], ['nonante', 90], ['cent', 100], ['cents', 100], ['mille', 1000]] as [string, number][]) VALUE.set(w, n);
export const isNumberWord = (f: string): boolean => VALUE.has(f) || /^\d+$/.test(f);
/** Reads a number from folded words at i. Hyphens must already be split. Returns the value and how many words it used. */
export function readNumber(w: string[], i: number): { n: number; used: number } | null {
  if (/^\d+$/.test(w[i] ?? '')) return { n: Number(w[i]), used: 1 };
  if (!VALUE.has(w[i] ?? '')) return null;
  let total = 0, cur = 0, j = i, last = Infinity;
  while (j < w.length) {
    let v = VALUE.get(w[j]); if (v === undefined) { if (w[j] === 'et' && (w[j + 1] === 'un' || w[j + 1] === 'une' || w[j + 1] === 'onze') && cur >= 20 && cur % 10 === 0 && j > i) { j++; v = VALUE.get(w[j])!; } else break; }
    if (v === 1000) { total += (cur || 1) * 1000; cur = 0; last = 1000; } else if (v === 100) { if (cur > 9 || (cur === 0 && j > i && last < 1000)) break; cur = (cur || 1) * 100; last = 100; }
    else if (v === 20 && cur % 100 === 4 && fold(w[j - 1] ?? '') === 'quatre') { cur = cur - 4 + 80; last = 20; }
    else if (j === i || (v < last && ((v < 10 && cur % 10 === 0 && (cur % 100 >= 20 || cur % 100 === 0 || (cur % 100 === 10 && v >= 7))) || (v >= 10 && v < 20 && (cur % 100 === 0 || cur % 100 === 60 || cur % 100 === 80)) || (v >= 20 && cur % 100 === 0)))) { cur += v; last = v < 20 && v >= 10 ? 10 : v; }
    else break; j++;
  }
  return { n: total + cur, used: j - i };
}
/** 1250 -> "12,50 €" */
export function euros(c: number): string { const e = Math.floor(Math.abs(c) / 100), r = Math.abs(c) % 100, s = String(e).replace(/\B(?=(\d{3})+$)/g, '\u202f'); return `${c < 0 ? '−' : ''}${s}${r ? `,${String(r).padStart(2, '0')}` : ''}\u00a0€`; }
export function eurosAloud(c: number): string { const e = Math.floor(c / 100), r = c % 100; return e ? `${words(e)} euro${e > 1 ? 's' : ''}${r ? ` ${words(r)}` : ''}` : `${words(r)} centime${r > 1 ? 's' : ''}`; }
