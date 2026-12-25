import type { Gist } from '../kid/contract';

/** Did the rules use every word? 물 is 물 and 물 줘 wants some, but 물 뜨거워 has a word left over, and so has 괴물 있어. What is left over is for a model, however short the sentence. */
const CALLED = /^(엄마|아빠|할머니|할아버지|선생님|쌤|아줌마|아주머니|아저씨|이모|[가-힣]{1,3}[아야])(?=[\s,!~]|$)[\s,!~]*/, BEHIND = /[\s,]+(엄마|아빠|할머니|할아버지|선생님)$/;
const FILL = /(^|\s)(있잖아요?|나|저|나도|저도|내가|제가|진짜로?|정말|너무|지금|빨리|얼른|좀|그냥|제발|또|많이|조금만|조금|응|네|으응|아|어|음)(?=\s|$|[,!])[,!]?/g;
const COUNT = '(\\s?(하나만|한 개만|하나|한 개|한 입|한 컵|두 개|둘|더|좀|이거))*', ASKS = '(주세요|줘요?|주라|먹고 싶어요?|먹고 싶다|마시고 싶어요?|먹을래요?|마실래요?|갖고 싶어요?|가지고 싶어요?|있어요?\\?|사 ?줘요?|사 주세요|주실래요\\?|줄래\\?)';
const SAME: Record<string, string> = { 밥: '(밥|맘마)', 과자: '(과자|까까)', 계란: '(계란|달걀)', 자동차: '(자동차|빠방|차)', 가게: '(가게|슈퍼|편의점)', 유치원: '(유치원|어린이집)', 아이스크림: '(아이스크림|아스크림)', 주스: '(주스|쥬스)' };
const SHAPE: Record<string, RegExp> = {
  help: /^(도와 ?(줘요?|주세요)|help( me)?)$/i, feel: /^((기분 )?좋아요?|슬퍼요?|화나요?|화났어요?|속상해요?|신나요?|기뻐요?|재밌어요?|재미있어요?)$/,
  greet: /^(안녕|안녕하세요|안녕히 주무셨어요|잘 잤어요?|좋은 아침|다녀왔습니다|나? ?왔어요?|hi|hello|good morning)$/i, bye: /^(안녕|잘 자요?|안녕히 (주무세요|계세요|가세요)|잘 가|바이바이|빠이빠이|갈게요?|이따 봐요?|내일 (봐요?|만나요?)|다녀오겠습니다|다녀올게요?|bye|bye bye|good ?night)$/i,
  yes: /^(응+|네+|예|어+|좋아요?|그래요?|알았어요?|맞아요?|yes|yeah|ok|okay)$/i, no: /^(아니야?|아니요|아니에요|안 ?돼요?|싫어요?|no)$/i, thank: /^(고마워요?|고맙습니다|감사합니다|thanks?|thank you)$/i, sorry: /^(미안|미안해요?|죄송해요|죄송합니다|잘못했어요?|sorry|i.?m sorry)$/i, love: /^(사랑해요?|i love you)$/i,
  stop: /^(하지 ?마(요|세요)?|그만(해|해요)?|돌려 ?(줘요?|주세요)|내 ?거야|내놔|stop|stop it)$/i, refuse: /^(싫어요?|안 ?(해|할래|먹어|먹을래|갈래|가|자|잘래)요?)$/, play: /^(같이 )?(놀자|놀아요?|놀래요?\??|놀아 ?(줘|주세요)|숨바꼭질 ?(하자|할래)|술래잡기 ?(하자|할래)|소꿉놀이 ?(하자|할래))$/,
  need: /^(쉬( 마려워요?)?|응가( 마려워요?)?|화장실( 가고 싶어요?| 갈래요?)?|배(가)? ?고파요?|배고픈데요?|목(이)? ?말라요?|졸려요?|피곤해요?|추워요?|보고 ?싶어요?|넘어졌어요?( 피( ?나요?)?| 아파요?)?|(무릎|손|코)?(이|가|에서|에)? ?피 ?나요?|더워요?|무서워요?|심심해요?|아파요?|(배|머리|목|다리|무릎|손)(가|이)? ?아파요?|아야|i.?m (hungry|thirsty|tired|sleepy|cold|hot|scared)|i need (a wee|to pee|the toilet))$/i,
};
const FOREIGN = /^(can i have |i want |give me |some |a |the )*(bread|toast|milk|water|rice|juice|banana milk|egg)( please)?$/i;
export function explained(text: string, g: Gist): boolean {
  if (g.not) return false; let t = text.trim().replace(/[.!~…]+$/, '').replace(/\s+/g, ' '); if (!/[가-힣]/.test(t)) return FOREIGN.test(t.replace(/[?!,]/g, '').trim()) || (SHAPE[g.kind]?.test(t.replace(/,? (mum|mom|mummy|mommy|dad|daddy|grandma|grandpa|teacher)$/i, '')) ?? false);
  const name = CALLED.exec(t)?.[1]; if (name) t = t.replace(CALLED, ''); t = t.replace(BEHIND, '').replace(FILL, ' ').replace(/[,!]/g, ' ').replace(/\s+/g, ' ').trim();
  if (g.kind === 'call') return !t; if (!t) return !!SHAPE[g.kind]?.test(text.trim().replace(/[.!?~…]+$/, '')) || g.kind === 'yes';
  const w = g.word && (SAME[g.word.text] ?? g.word.text.replace(/\s/g, ' ?')); if (g.kind === 'want') return !!w && new RegExp(`^(이거|이|그|저)? ?${w}(을|를|이|가|도|만)?${COUNT}( ?${ASKS})?$`).test(t);
  if (g.kind === 'ask_where') return new RegExp(`^${w ?? '(엄마|아빠|할머니|가온이|콩이|선생님|화장실)'}(은|는|이|가)? ?(어디|어디 ?(있어|야|예요|가 있어|있어요|에 있어|에 있어요|계셔|계세요))\\??$`).test(t.replace(/\?$/, '')) || (!!name && !!g.who && /^(어디|어디 ?(있어|야|있어요|계세요))\??$/.test(t));
  if (g.kind === 'need' && /\?$/.test(text.trim())) return false; // 다리 아파? asks after somebody else.
  return SHAPE[g.kind]?.test(t.replace(/\?$/, '')) ?? false;
}
/** Lost, or cannot find the grown-up who should be there. This is never talked over with a model: the town has a way of its own to bring somebody home. */
export const LOST = /길(을)?\s?(잃|몰라|모르)|집(이|에)?.{0,8}(몰라|모르겠)|(엄마|아빠|할머니|선생님)(가|이|를|을)?\s?(없어|없다|안 보여|못 찾|잃어)|\b(lost|can.?t find|where is my (mum|mom|mummy|mommy))\b/i;
