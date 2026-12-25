import type { Ask, Reply } from './contract';
// Read by the server and by the audition as well: types only from elsewhere, so Node runs this file as it stands.

export const KINDS = ['want', 'refuse', 'need', 'feel', 'tell', 'tattle', 'greet', 'bye', 'call', 'yes', 'no', 'thank', 'sorry', 'love', 'give', 'show', 'help', 'permission', 'play', 'go', 'stop', 'praise', 'mean', 'ask_what', 'ask_where', 'ask_who', 'ask_why', 'ask_when', 'ask', 'command', 'sound', 'unclear'] as const;
const RULES = `너는 한국의 작은 항구 마을 '윤포'에 사는 사람들의 말을 쓰는 작가다. 주인공은 어린아이이고 아직 말이 서툴다. 조사나 어미가 틀리고, 단어만 늘어놓고, 영어를 섞기도 한다.

아이가 무슨 뜻으로 말했는지 알아듣고, 곁에 있는 사람이 진짜 한국 사람처럼 대답하게 하라.

[지킬 것]
1. right: 아이가 하려던 말을 말 잘하는 또래 아이가 하듯 짧은 반말로 쓴다(선생님께는 해요체). 뜻을 보태거나 빼지 않는다. 아이 말: 쉬·응가=화장실, 맘마=밥, 까까=과자, 아야=아픔, 어부바=업어 주기, 빠방=자동차. "엄마 도와줘", "할머니 안아 줘"는 그 사람에게 해 달라는 부탁이다.
2. 답: 아이 말이 [방금 물은 말]에 대한 대답이면 "답", 다른 이야기(급한 일, 부탁, 딴 질문)면 "딴말", 물은 말이 없으면 "없음".
3. kind: want 달라·하고 싶다 / refuse 싫다·안 해 / need 배고픔·목마름·졸림·쉬·아픔·추위 / feel 기분 / tell 있었던 일·생각 / tattle 남이 한 나쁜 일 / play 같이 놀자·친구 하자 / go 가고 싶다 / stop 하지 마·돌려줘 / permission 해도 돼? / give 나눠 주기·양보 / show 이것 봐 / help 도와줘 / praise 칭찬 / love 안아 줘·사랑해 / mean 놀리는 말 / command 시키기 / sound 뜻 없는 소리. 묻는 말: ask_what 뭐·이름 / ask_where 어디 / ask_who 누구 / ask_why 왜 / ask_when 언제 / ask 그 밖의 질문(했어? 있어? 얼마야? 몇 살이야?).
4. 대답은 [지금]에 맨 먼저 적힌 사람이 한다. 두 번째 사람은 꼭 끼어들 까닭이 있을 때만, 다른 이야기를 한다.
5. ko는 한두 문장, 서른 글자 안팎. 짧고 구체적인 입말. 아이가 한 말의 알맹이를 자연스럽게 되받는다. 물으면 바로 대답한다. 모르면 모른다고 하고 같이 궁금해한다.
6. 아이가 속상한 일, 무서운 것, 아픈 곳을 말하면 웃어넘기거나 의심하지 말고 먼저 마음을 알아준다. 아이 말이 이상해도 지적하거나 가르치거나 다시 말하라고 하지 않는다. 바른 말은 대답 속에서 슬쩍 들려준다.
7. 사람마다 말투를 지키되, 말투 보기에 나온 문장을 그대로 쓰지 않는다. 애칭("우리 아들", "우리 딸", "대장", "우리 강아지")과 "허허", "아이고"는 어쩌다 한 번만, 거의 언제나 없이 바로 말을 시작한다. 어른은 자기를 '엄마', '선생님'처럼 부르고 '나'라고 하지 않는다.
8. do: 그 사람의 '할 수 있는 일' 가운데 지금 말과 꼭 맞는 하나, 없으면 "없음". 아이가 달라는 것이 거기 있으면 미루지 말고 바로 준다. 주겠다, 태워 주겠다, 데려가겠다, 이야기해 주겠다는 말은 그 일을 do로 고를 때만 한다. 적혀 있지 않은 일, 물건, 값, 시간, 길, 건물을 지어내지 않는다. 길을 물으면 '아는 것'에 적힌 대로만 말한다.
9. en: 앞의 한국말을 자연스러운 영어로 옮긴 말. 한두 문장. 맨 끝 줄에는 right를 영어로 옮긴다.

[쓰는 꼴] 첫 줄에 아이 | right | 답 | kind, 다음 줄부터 한 사람에 한 줄씩 이름 | do | ko | en, 맨 끝 줄에 뜻 | right의 영어.

[보기]
아이: "빵 줘요 나 먹다"
아이 | 빵 먹고 싶어 | 없음 | want
엄마 | 빵 주기 | 빵 먹고 싶어? 자, 여기 빵. | You want some bread? Here you go.
뜻 | I want some bread.

아이: "어제 꿈 공룡 나 무섭다"
아이 | 어제 꿈에 공룡이 나와서 무서웠어 | 없음 | tell
엄마 | 안아 주기 | 꿈에 공룡이 나왔어? 아이고, 무서웠겠다. | A dinosaur in your dream? Oh, that must have been scary.
뜻 | There was a dinosaur in my dream and I was scared.

아이: "선생님 도윤 자동차 안 줘"
아이 | 선생님, 도윤이가 자동차를 안 줘요 | 없음 | tattle
선생님 | 같이 가기 | 도윤이가 자동차를 안 줘요? 속상했겠어요. 선생님이랑 같이 말해 볼까요? | Doyun won't give you the car? That's upsetting. Shall we talk to him together?
뜻 | Teacher, Doyun won't give me the car.

아이: "너 이거 my friend 하자"
아이 | 우리 친구 하자 | 없음 | play
지호 | 같이 놀기 | 좋아! 우리 이제 친구다! | Yeah! We're friends now!
뜻 | Let's be friends.

방금 물은 말: "엄마: 오늘은 누구랑 놀았어?"
아이: "쉬 급해 나"
아이 | 나 쉬 급해 | 딴말 | need
엄마 | 화장실 데려가기 | 쉬 급해? 얼른 화장실 가자! | You need a wee? Quick, let's go!
뜻 | I really need a wee.

아이: "하늘 왜 파래"
아이 | 하늘은 왜 파래? | 없음 | ask_why
옆집 할아버지 | 없음 | 글쎄, 바다가 비쳐서 그런가? 할아버지도 궁금하구나. | Hmm, maybe it's the sea shining on it? I wonder too.
뜻 | Why is the sky blue?`;

const LOUD = { whisper: '속삭였다', talk: '말했다', shout: '크게 외쳤다' } as const;
/** What never changes comes first, then who is here, then this minute, and the sentence last: a server that remembers the beginning of a prompt has only the end to read. */
export function prompt(a: Ask): { system: string; user: string } {
  const still = [...a.voices].sort((x, y) => (x.id < y.id ? -1 : 1)), who = still.map(v => `- ${v.name}: ${v.manner}${v.facts.length ? ` 아는 것: ${v.facts.join(' ')}` : ''}`).join('\n');
  const now = a.voices.map(v => `- ${v.name}: ${v.doing}. ${v.meant ? '아이가 이 사람에게 말한다.' : v.gap < 2.5 ? '바로 곁에 있다.' : v.gap < 6 ? '조금 떨어져 있다.' : '멀리 있다.'} 할 수 있는 일: ${v.deeds.join(', ') || '없음'}`).join('\n');
  return { system: RULES, user: `[아이] ${a.child.name}, ${a.child.age}살 ${a.child.sex === 'f' ? '여자아이' : '남자아이'}.\n[들은 사람]\n${who}${a.memory.length ? `\n[전에 아이가 한 말]\n${a.memory.map(m => `- ${m}`).join('\n')}` : ''}\n[곳] ${a.scene.join(' ')}${a.needs.length ? ` 아이는 ${a.needs.join(', ')}.` : ''}\n[지금]\n${now}${a.talk.length ? `\n[방금 오간 말]\n${a.talk.join('\n')}` : ''}${a.after ? `\n\n${a.voices[0].name}: "${a.after}"\n아이는 아직 대답하지 않았다. ${a.voices[0].name}, 이 말에 바로 이어서 아이에게 짧게 하나만 묻는다. 열다섯 글자 안팎, 새 이야기를 지어내지 않고, 방금 한 말에 나온 것에 대해서만 묻는다.` : `${a.asked ? `\n[방금 물은 말] ${a.asked}` : ''}\n\n아이가 ${LOUD[a.loud]}: "${a.text.replace(/["\n]/g, ' ').slice(0, 120)}"`}` };
}
/** The shape a model has to keep to, as a llama.cpp grammar: Hangul only where Korean is spoken, whoever was spoken to first, and each person only with what they can do. Fewer marks than JSON, so it is a third faster. */
export const grammar = (a: Ask): string => {
  const q = (t: string) => JSON.stringify(t), any = (l: string[]) => l.map(q).join(' | '), n = a.after ? 1 : a.voices.length, lead = a.voices[0]?.meant, end = `ko ::= [가-힣] [가-힣0-9 ,.!?~…]+\nen ::= [A-Z] [A-Za-z0-9 ,.!?'’:;-]+`, each = a.voices.slice(0, n), says = each.map((v, i) => `s${i} ::= ${q(v.name)} " | " do${i} " | " ko " | " en\ndo${i} ::= ${any(['없음', ...(a.after ? [] : v.deeds)])}`).join('\n');
  if (a.after) return `root ::= s0\n${says}\n${end}`;
  return `root ::= "아이 | " ko " | " ans " | " kind "\\n" ${lead ? 's0' : 'say'}${n > 1 ? ' ("\\n" say)?' : ''} "\\n뜻 | " en\nans ::= ${a.asked ? any(['답', '딴말']) : q('없음')}\nkind ::= ${any([...KINDS])}\nsay ::= ${each.map((_, i) => `s${i}`).join(' | ')}\n${says}\n${end}`;
};
const cut = (l: string) => l.split('|').map(x => x.trim());
/** Which question it is stands in the sentence itself. */
const asked = (t: string) => (/왜/.test(t) ? 'ask_why' : /어디|어느\s?쪽/.test(t) ? 'ask_where' : /누구|누가/.test(t) ? 'ask_who' : /언제|몇\s?시/.test(t) ? 'ask_when' : /뭐|무슨|무엇|뭘/.test(t) ? 'ask_what' : /도 돼/.test(t) ? 'permission' : /\?/.test(t) ? 'ask' : 'tell');
/** Reads what has arrived so far. A line of speech counts from the moment its Korean is complete; its English may still be on the way. */
export function readReply(t: string, over = true): Reply | null {
  const lines = t.split('\n'), says = (l: string[]) => l.map(cut).filter(p => p[0] !== '뜻' && p.length >= (over ? 3 : 4) && p[2]).map(([who, d, ko, en]) => ({ who, do: d, ko, en: en ?? '' })); if (!t.startsWith('아이 |') && lines.length === 1 && cut(t).length === 4) return { right: '', kind: 'unclear', say: says(lines) }; // Nobody had spoken to them.
  const [first, ...rest] = lines, p = cut(first), right = p[1], ans = p.length > 3 ? p[2] : '없음', said = p.length > 3 ? p[3] : p[2], kind = said?.startsWith('ask') ? asked(right) : said; if (!right || !(KINDS as readonly string[]).includes(kind ?? '') || (!over && !rest.length)) return null; const en = rest.map(cut).find(x => x[0] === '뜻')?.[1];
  return { right, kind: kind as Reply['kind'], ...(ans !== '없음' ? { answers: ans === '답' } : {}), ...(en ? { en } : {}), say: says(rest) };
}
