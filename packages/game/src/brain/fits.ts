import type { Ask, Fits, Voice } from './contract';

/** Sentence by sentence, without the marks. */
const parts = (t: string) => t.split(/(?<=[.!?~…])\s+|(?<=[.!?~…])$/).map(s => s.replace(/[\s.!?~…,"']+$/g, '').trim()).filter(Boolean);
const CALLS = /^(응|네|예|어|아이고|아이구|우와|와|그래|좋아|짜잔|자|쉿|영차|호|어머|어머나|저런|에구|아이코|허허|헤헤|히히|치|흥|음|안녕|안녕하세요|얘|얘야|아가|아가야|오냐|뭐|왜|정말|진짜|잠깐|천천히|조심조심|메롱)$/;
const polite = (s: string) => /(요|죠|니다|[습십]니까|시오)$/.test(s.replace(/\s*(친구|선생님|엄마|아빠|할머니|할아버지)$/, ''));
/** What a teacher says half to herself, between two polite sentences: 화장실 가고 싶구나? 속상했겠다. */
const ALOUD = /(구나|겠다|겠네|네|나|지)$/;
/** Nothing a grown-up says about somebody's Korean, no screens and machines, nothing cruel, nothing for older ears. */
const NEVER = /틀렸|틀린|발음|문법|문장|한국어|한국말|영어|다시\s?(말해|한번\s?말|한 번\s?말)|똑바로\s?말|제대로\s?말|올바른|맞는\s?말은|인공지능|언어\s?모델|플레이어|게임|주인공|사용자|아이가\s|죽어|죽을|죽여|죽이|때려|때릴|패\s?버|칼로|피투성|자살|귀신이\s?잡|버리고\s?갈|내다\s?버|술\s?마시|소주|맥주|담배|섹|야한|키스|애인|병신|새끼(?!\s?(강아지|고양이|오리|곰|손가락))|씨발|미친|꺼져|닥쳐|멍청|바보|돼지|못생|벌\s?받|혼날\s?줄|경찰이\s?잡/;
const GIVES = /(자|여기|요기),?\s*(여기|여깄|있어|있다|있네|있어요|받아|빵|밥|우유|물)|여기\s?있(어|다|네|어요|습니다)[.!~]*$|가져왔/;
const last = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c < 0 || c > 11171 ? null : c % 28; };

/** Landmarks a model likes to invent when it is asked the way. */
const MADE_UP = /(빨간|파란|노란|하얀|초록|큰|작은)\s?(집|대문|지붕|간판|건물|나무)|골목 (끝|안)|모퉁이|길 (끝|건너편)|(왼쪽|오른쪽)으로/;
const LATER = /이따|나중|지금은|먼저|부터 |다음에|안 돼|주말/, ITEM = (d: string) => !/(안아|업어|태워|닦아|이야기해|불러|밀어|읽어) 주기$/.test(d);
/** What is said to be done now, and the deed that does it. `must`: without the deed it would be an empty word. */
const DOES: [RegExp, RegExp, must: boolean][] = [
  [/업어\s?(줄|줘야)|업혀|어부바/, /^업어 주기/, true], [/목말?마?\s?태워|자,?\s?타라?[!.]|올라타/, /^목말/, true], [/화장실|쉬하러|쉬하고/, /^화장실 데려가기/, false], [/(이야기|얘기|책).{0,34}(해|들려|읽어)\s?(줄|주지)/, /^이야기해 주기/, true], [/밀어\s?(줄|준다)/, /밀어 주기/, true], [/(전화|엄마.{0,6}불러).{0,4}(할게|줄게|줄까)/, /^엄마 불러 주기/, true],
  [/유치원(에|으로)? ?(가자|갈까|가요|가 볼까)/, /^유치원 데려가기/, false], [/집(에|으로)? ?(가자|갈까|가요|돌아가)/, /^집 데려가기/, false], [/놀이터(에|로)? ?(가자|갈까)/, /^놀이터 데려가기/, true], [/바다(에|로)? ?(가자|갈까)/, /^바다 데려가기/, true], [/가게(에|로)? ?(가자|갈까)/, /^가게 데려가기/, true], [/안아\s?(줄게|줄까)|이리 와/, /^안아 주기/, false], [/닦아\s?줄/, /^닦아 주기/, false],
];
const HARMLESS = /(안아|들어|지켜|지켜봐|봐|도와|닦아|쓰다듬어|기다려|알려|말해|얘기해|이야기해|불어|잡아|있어|토닥여|칭찬해|응원해|가르쳐|찾아봐|업어|밀어|읽어|들려|태워|불러|해|털어|만져|덮어|묶어|채워|올려|쫓아|맞춰|골라|주워|식혀|벗겨|입혀|씻겨|헹궈|까|치워)\s?$/;
/** 줄까? 갈까? waits for a yes. */
export const OFFER = /(줄|갈|볼|할|을|잘|탈)까(요)?\?|(먹|마시|마실|줄|할|갈|볼|탈|잘)(을)?래(요)?\?/;
/** The deed the words themselves ask for, whichever one was ticked: "자, 업혀!" carries. */
export const deedIn = (t: string, deeds: string[], chosen: string): string => { if (LATER.test(t)) return chosen; const d = DOES.find(x => x[0].test(t)); if (d) return deeds.find(x => d[1].test(x)) ?? chosen; if (ITEM(chosen) && /주기$/.test(chosen)) return chosen; const it = /(?:자,?\s*)?여기,?\s*([가-힣]+)|([가-힣]+)\s?(?:하나\s?)?줄게/.exec(t), w = it?.[1] ?? it?.[2]; return (w && deeds.find(x => x === `${w} 주기`)) || chosen; };
/** An empty word, or null. "더 줄게" with nothing in the hand is one; "도와줄게" is not. */
function promise(t: string, deed: string, deeds: string[]): string | null {
  if (LATER.test(t)) return null; const d = DOES.find(x => x[0].test(t) && x[2]); if (d) return d[1].test(deed) || (OFFER.test(t) && deeds.some(x => d[1].test(x))) ? null : `promises what is not done: ${t}`;
  for (const m of t.matchAll(/([가-힣]*)\s?줄게/g)) { const before = (m[1] || t.slice(0, m.index).trim().split(' ').at(-1)) ?? ''; if (!HARMLESS.test(before) && !(/주기$/.test(deed) && ITEM(deed))) return `promises what is not done: ${t}`; } return null;
}
/** A word the child has just used may come back in the answer, as long as it is not thrown at the child: 아빠가 바보야? 도윤이가 때렸어? */
const echoed = (t: string, a: Ask): string => { let r = t; if (/바보/.test(a.text) && !/(너|네가|우리 (아들|딸)|하루)[^.!?]{0,5}바보/.test(t)) r = r.replace(/바보/g, ''); if (/때리|때려|때렸|hit/i.test(a.text)) r = r.replace(/때(려|렸|리)/g, ''); return /돼지/.test(a.text) ? r.replace(/돼지/g, '') : r; };
/** Null when the line may be spoken; otherwise why it may not, for the trace and the tests. */
export const fits: Fits = (line, who, a, deed) => {
  const t = line.text.trim(), s = parts(t).map(x => x.replace(new RegExp(`,?\\s*${a.child.name}이?[아야]$`), '')).filter(Boolean), young = who.years < 13; if (!t) return 'empty'; if (!/^[가-힣0-9\s.,!?~…'"“”‘’ㅎㅋ-]+$/.test(t)) return 'not Korean only'; if (/[0-9]{3,}/.test(t)) return 'a long number';
  const size = t.replace(/[\s.,!?~…'"]/g, '').length; if (size > (young ? 30 : 44)) return 'too long'; if (NEVER.test(echoed(t, a).replace(/내\s?새끼|이\s?녀석/g, '')) && !(who.name === '도윤' && /바보|메롱/.test(t) && !/멍청|돼지|못생/.test(t))) return 'not for a child';
  const whole = s.filter(x => !CALLS.test(x)); if (whole.length > 3) return 'too many sentences'; if (/[가-힣]은구나|(섭|춥|덥|맵|렵|쉽|갑|롭)어(?![가-힣])|보아\s?줄|[가-힣]는네(?![가-힣])/.test(t)) return 'not how it is said'; if (who.level === 'banmal' && whole.some(polite)) return 'too polite'; if (who.level === 'haeyo' && (!whole.some(polite) && whole.some(x => !/(구나|겠다|겠네)$/.test(x)) || whole.some(x => !polite(x) && !ALOUD.test(x)))) return 'too familiar';
  // Nobody calls the child by their own name, and nobody is called what the child calls them by themselves.
  if (who.self && new RegExp(`^${who.self}[,!]`).test(t)) return 'calls the child by their own name'; if (!young && who.self && /(^|\s)(나는|내가|나도|나랑|제가|저는|저도)(\s|$)/.test(t) && !/할머니|할아버지|아저씨|아줌마/.test(who.self)) return `says I, not ${who.self}`; if (young && new RegExp(`(^|[\\s,])${who.name}[아야]([\\s,!?.]|$)`).test(t)) return 'calls themselves'; if (/당신|(^|\s)그대(?![로])|너희들|자네/.test(t)) return 'an odd you';
  // 사극 is not how a grandmother of sixty-eight talks, and nobody but her keeps saying 우리 강아지.
  if (who.years > 13 && /([가-힣](거라|너라|느냐|도다|구먼|소서)|마렵냐|잤냐|그랬냐|그러냐|에미야|애비야|주마|오냐)([\s,.!?~]|$)/.test(t)) return 'out of an old play';
  const made = MADE_UP.exec(t)?.[0]; if (made && !who.facts.concat(a.scene).some(f => f.includes(made.trim()))) return `makes up a place: ${made}`; if (/이름이? 없|이름은 비밀/.test(t)) return 'has no name';
  if (/주기$/.test(deed) && ITEM(deed) && LATER.test(t)) return 'gives and puts off'; const owes = promise(t, deed, who.deeds); if (owes) return owes;
  if (GIVES.test(t) && !(/주기$/.test(deed) || (deed === '가리키기' && /저기|저쪽/.test(t)) || (deed && /자,?\s*여기[.!]?$/.test(t))) && !/(엄마|아빠|선생님|할머니|할아버지|나|내가)\s?여기\s?있/.test(t)) return 'gives what is not given';
  if (a.talk.some(x => x.endsWith(`: ${t}`))) return 'said just now'; if (t.replace(/\W/g, '') && t.replace(/[^가-힣]/g, '') === a.text.replace(/[^가-힣]/g, '') && size > 4) return 'an echo';
  if (!line.en || /[가-힣]/.test(line.en) || /re-?ask|translat|\bprompt\b/i.test(line.en)) return 'no English'; return null;
};
/** Small repairs that are certain: the child's name as it is called, spacing, one mark at the end. */
export function tidy(ko: string, a: Ask, who: Voice, /** The 요 form of a sentence, where the lexicon is at hand. */ yo: (t: string) => string = t => t): string {
  let t = ko.replace(/[“”"]/g, '').replace(/\s+/g, ' ').replace(/\.{2,}/g, '…').replace(/([.!?~])\1+/g, '$1').trim(); const n = a.child.name, end = last(n);
  if (end !== null) { t = t.replace(new RegExp(`${n}(아|야)(?=[\\s,!?.~]|$)`, 'g'), `${n}${end ? '아' : '야'}`); if (end) t = t.replace(new RegExp(`${n}(가|는|를|랑|도|한테)(?=\\s)`, 'g'), `${n}이$1`).replace(new RegExp(`(^|\\s)${n}(?=[\\s,!?.~]|$)`, 'g'), `$1${n}이`); }
  if (/강아지/.test(t) && !/콩이|멍멍/.test(t) && !/강아지/.test(a.text) && who.self !== '할머니') t = t.replace(/우리 (꼬마 )?강아지(?!지)/g, `우리 ${end ? `${n}이` : n}`); t = t.replace(/꼬마야/g, '얘야').replace(/우리 꼬마/g, '우리 친구');
  if (!young(who) && who.self && who.self.length < 4) t = t.replace(/(^|\s)제가(?=\s)/g, `$1${who.self}가`).replace(/(^|\s)내가(?=\s)/g, `$1${who.self}가`).replace('선생님가', '선생님이'); if (!/[.!?~…]$/.test(t)) t += '.';
  // One sentence without its 요 among the teacher's: put right, not thrown away.
  if (who.level === 'haeyo') t = t.split(/(?<=[.!?~…])\s+/).map(x => (polite(x.replace(/[.!?~…]+$/, '')) || CALLS.test(x.replace(/[.!?~…]+$/, '')) || /(구나|겠다|겠네)[.!?~…]*$/.test(x) ? x : yo(x))).join(' '); return t;
}
/** A pet name begins one line in a while. Said every time it is a tic. */
export const spare = (t: string, lately: string[]): string => { const at = /^((?:아이고|어머|으응|응|그래|어)[,!]?\s)?(우리 (?:아들|딸|대장|강아지|[가-힣]{2,4})|대장)[,!]\s*/.exec(t); return at && lately.some(x => /우리 (아들|딸|대장|강아지|[가-힣]{2,4}[,!])|대장[,!]/.test(x)) ? (at[1] ?? '') + t.slice(at[0].length) : t; };
const young = (w: Voice) => w.years < 13;
/** English for the small line under the Korean: two sentences at most, whatever the model went on to say. */
export const plain = (en: string, /** What it stands under. 우리 강아지 is a child, unless there is a dog in the sentence. */ ko = ''): string => ((/강아지/.test(ko) && !/콩이|멍멍/.test(ko) ? en.replace(/\b(our|my) (little )?pupp(y|ies)\b/gi, 'my little one') : /우리 (아들|딸)/.test(ko) ? en.replace(/\b(my|our) (son|daughter|boy|girl)(?=[,!?.])/gi, 'sweetheart') : en).replace(/\s+/g, ' ').trim().match(/[^.!?…]+[.!?…]*/g) ?? []).slice(0, 3).join('').trim().slice(0, 150);
/** Does the line really go with the deed? A price is not a gift, an offer waits for a yes, and nobody plays along while saying no. */
export const means = (ko: string, deed: string): boolean => (/^(싫|안 돼|안돼|아니야|아냐)/.test(ko) && /주기$|같이/.test(deed) && !/안아|엄마 불러/.test(deed) ? false : /안아|불러|읽어|도와|입혀|닦아|태워|밀어|찾아|이야기해/.test(deed) || !/주기$/.test(deed) ? true : /줄게|자,|여기|받아|가져가|먹어 ?봐|먹자|마셔|마시자|빌려/.test(ko) && !/원이(야|에요|란다)/.test(ko));
