import { describe, expect, test } from 'vitest';
import { meaning, type PlaceKind } from '../../src/core';
import { brief, read } from './brief';

/** place | what was typed (several wordings with ;) | what it means */
const CASES = `
# ordering
restaurant|김밥 두 줄 주세요;김밥 두 줄이요;김밥 2줄 주세요;김밥두줄주세요;김밥을 두 줄 주세요;김밥 두 줄 주시겠어요?;김밥 두 줄 부탁드려요;김밥 두 줄 할게요;김밥 두 줄 시킬게요;김밥 두 줄 먹을게요|order food.gimbap×2
restaurant|김밥 네 줄 주세요;김밥 4줄이요;김밥 넷 주세요|order food.gimbap×4
cafe|커피 두 잔 주세요;커피 두 잔요;커피 두 잔;커피 둘 주세요;커피 두 잔 줘;커피 두 잔 주십시오;커피 두 잔 주문할게요;커피 이 잔 주세요;커피 둘 잔 주세요;커피 두 개 주세요;keopi du jan juseyo;coffee 두 잔 주세요|order drink.coffee×2
restaurant|김치찌개 하나랑 소주 한 병 주세요;김치찌개 하나하고 소주 한 병 주세요;김치찌개 하나, 소주 한 병이요;김치찌게 하나랑 소주 한병 주세여;김치찌개 하나 소주 한 병 주세요|order food.kimchi_stew×1, drink.soju×1
restaurant|삼겹살 삼 인분 주세요;삼겹살 3인분이요|order food.pork_belly×3
restaurant|비빔밥 하나 주세요. 고추장은 빼 주세요;비빔밥 하나 고추장 빼고 주세요;비빔밥 하나 고추장 없이 주세요|order food.bibimbap×1 -food.chilli_paste
restaurant|안 매운 걸로 주세요;덜 매운 걸로 주세요|order item.thing×1 -quality.spicy
restaurant|안 맵게 해 주세요;덜 맵게 해 주세요;맵지 않게 해 주세요|request act.make who=you what=that item.thing how=-quality.spicy
cafe|따뜻한 커피 한 잔 주세요|order drink.coffee×1 +quality.warm
restaurant|냉면 곱빼기로 주세요|order food.cold_noodles×1 +quality.large
restaurant|네 개 주세요;네 개요|order item.thing×4
market|이거 주세요;이거요;이걸로 주세요;이걸로 할게요;이거 살게요;이거 하나 주세요|order this item.thing×1
market|저거 두 개 주세요|order that item.thing×2
market|쌀 오 킬로 주세요;쌀 5킬로 주세요|order food.rice×5
market|고등어 두 마리 주세요|order food.mackerel×2
convenience|담배 한 갑 주세요|order item.cigarette×1
pharmacy|감기약 주세요;감기약 하나 주세요;감기약 필요해요|order item.cold_medicine×1
restaurant|비빔밥 하나 안 맵게 해 주세요;비빔밥 하나 주세요. 안 맵게 해 주세요|order food.bibimbap×1 -quality.spicy
cafe|포장해 주세요;포장이요;가져갈게요|order  takeaway
cafe|먹고 갈게요;여기서 먹을게요;여기서 마시고 갈게요|order  here
restaurant|몇 명이세요?|ask how_many? number.person who=you
restaurant|두 명이에요;두 명이요;두 사람이에요|tell number.person who=us n=2
# paying and bargaining
market|이거 얼마예요?;이거 얼마에요;이게 얼마예요;이건 얼마예요?;이거 얼마죠?;igeo eolmayeyo|ask_price this item.thing
market|사과 얼마예요?;사과는 얼마예요?;사과가 얼마예요?;사과 얼마야?|ask_price food.apple
market|깎아 주세요;좀 깎아주세요;조금만 깎아 주세요;싸게 해 주세요;좀 싸게 주세요|haggle less
market|만 원에 주세요;만원에 주세요;10000원에 주세요;10,000원에 주세요;만 원에 해 주세요;만 원이요;만 원 어때요?|haggle ₩10000
market|만 오천 원에 주세요;만오천원에 주세요;15,000원에 주세요;1만5천원에 주세요|haggle ₩15000
market|너무 비싸요;너무 비싼데요;너무 비싸네요|complain quality.expensive
restaurant|계산할게요;계산해 주세요;계산이요;계산서 주세요;다 해서 얼마예요?|ask_bill
convenience|카드로 할게요;카드로 계산할게요;카드요;카드로 낼게요|pay card
convenience|현금으로 할게요;현금이요;현금으로 낼게요|pay cash
convenience|봉투 필요 없어요;봉투는 필요 없어요;됐어요|decline
clothes|이거 환불하고 싶어요;이거 환불해 주세요|return_goods this item.thing×1 why act.refund
# asking the way
|화장실이 어디예요?;화장실 어디예요;화장실이 어디에 있어요?;화장실 어디 있어요?;화장실은 어디에 있나요?;화장실이 어딥니까?;hwajangsil eodiyeyo|ask where? act.exist who=place.toilet
|역에 어떻게 가요?;역까지 어떻게 가요?;역 어떻게 가요;역에 어떻게 갑니까?|ask how? act.go who=you to=place.station
|병원까지 얼마나 걸려요?|ask how_many? act.take_time to=place.hospital
|여기서 세워 주세요;여기 세워 주세요|request act.stop who=you to=me where=place.here
|시장까지 가 주세요;시장으로 가 주세요;시장에 가 주세요|request act.go who=you to=place.market
|길을 잃었어요;길을 잃어버렸어요|help_me
|이 근처에 약국 있어요?|ask act.exist who=place.pharmacy where=this place.near
# getting to know someone
|안녕하세요;안녕하세여;안녕 하세요;dkssudgktpdy;annyeonghaseyo;annyeong haseyo|greet
|이름이 뭐예요?;이름이 뭐에요;성함이 어떻게 되세요?;이름이 뭡니까?;이름이 뭐야?|ask what? person.name who=you
|저는 마이클이에요;저는 마이클입니다;제 이름은 마이클이에요;저는 마이클이라고 해요;마이클이라고 합니다;전 마이클이에요|introduce "마이클"
|미국에서 왔어요;저는 미국에서 왔어요;저는 미국 사람이에요;미국 사람입니다|introduce from place.usa
|저는 학생이에요;학생이에요;학생입니다|introduce person.student
|어디에서 왔어요?;어디서 왔어요?;어디서 오셨어요?|ask where? act.come[past] who=you
|몇 살이에요?;나이가 어떻게 되세요?|ask how_many? person.age who=you
|스물일곱 살이에요;스물일곱살이에요;27살이에요|tell person.age who=me n=27
|어디 살아요?;어디에 살아요?;어디 사세요?;어디에서 살아요?|ask where? act.live who=you
|무슨 일 하세요?;무슨 일을 해요?|ask what? act.work who=you
|저는 커피를 좋아해요;커피 좋아해요;저는 커피 좋아합니다|tell act.like who=me what=drink.coffee
|김치 좋아하세요?;김치를 좋아해요?|ask act.like who=you what=food.kimchi
|결혼했어요?;결혼하셨어요?|ask act.get_married[past] who=you
|아이가 두 명 있어요;아이 둘 있어요|tell act.have who=me what=person.child n=2
|우리 말 놓을까요?;말 놓아도 돼요?;우리 말 놓자|invite act.speak_casually who=us
# invitations and promises
|같이 갈까요?;같이 가요;같이 가자;같이 갈래요?;우리 같이 갑시다|invite act.go who=us
|저녁 같이 먹을래요?;같이 저녁 먹을까요?;저녁 같이 먹어요|invite act.eat who=us what=food.dinner
|커피 마실래요?;커피 한잔할래요?;커피 마시자|invite act.drink who=us what=drink.coffee
|영화 보러 갈래요?|invite act.see who=us what=topic.film
|내일 세 시에 만나요;내일 오후 세 시에 만나요;내일 3시에 만나요|invite act.meet who=us when=@15
|내일 봐요;내일 봐|farewell until time.tomorrow
|다음 주에 갚을게요|promise act.repay[future] who=me when=time.next_week
|내일 시간 있어요?|ask act.have who=you what=time.time when=time.tomorrow
|제가 도와드릴까요?;도와드릴까요?|offer act.help who=me to=you
|도와주세요;좀 도와주세요;도와주시겠어요?;도와줘|help_me
|죄송해요;미안해요;죄송합니다;미안해|apologize
|늦어서 죄송해요;늦어서 미안해요;늦어서 죄송합니다|apologize for act.be_late who=me
# body
hospital|머리가 아파요;머리 아파요;저는 머리가 아파요;머리가 아픕니다|tell feeling.sick who=me what=body.head
hospital|배가 아파요|tell feeling.sick who=me what=body.stomach
hospital|열이 나요;열이 있어요|tell act.happen who=body.fever / tell act.have who=me what=body.fever
|배고파요;배가 고파요;저 배고파요;배고파|tell feeling.hungry who=me
|목말라요;목이 말라요|tell feeling.thirsty who=me
|매운 거 못 먹어요;매운 거 잘 못 먹어요|tell !act.eat(can) who=me what=quality.spicy
|안 먹었어요;먹지 않았어요|tell !act.eat[past] who=me
# home and work
|이 동네 어때요?|ask how? act.be who=this place.village
|토요일 어때요?|invite act.meet who=us when=time.saturday
hairdresser|머리 좀 잘라 주세요|request act.cut who=you what=body.hair of me to=me
agency|방 있어요?;빈방 있어요?|rent place.room
agency|방 구하고 있어요;방을 찾고 있어요|rent place.room
agency|보증금 오백에 월세 사십으로 해 주세요;보증금 오백만 원에 월세 사십만 원으로 해 주세요|rent ₩400000 deposit ₩5000000
|일하고 싶어요;여기서 일하고 싶어요;아르바이트 구하고 있어요;일자리 있어요?|apply
|그만두겠습니다;그만둘게요;일을 그만두고 싶어요|resign
|보일러가 고장 났어요|complain act.break_down[past] who=item.heater
|문 좀 열어 주세요;문 열어 주세요|request act.open who=you what=item.door to=me
|이거 고쳐 주세요|request act.repair who=you what=this item.thing to=me
|담배 피우지 마세요|forbid act.smoke who=you what=item.cigarette
|여기 앉아도 돼요?;여기 앉아도 되나요?;여기에 앉아도 될까요?|ask act.sit(may) who=me where=place.here / ask act.sit(may) who=me to=place.here
police|지갑을 잃어버렸어요;지갑 잃어버렸어요|report act.lose[past] who=me what=item.wallet
# repair
|다시 한번 말해 주세요;다시 말씀해 주세요;뭐라고요?;네?;못 알아들었어요|repair repeat
|천천히 말해 주세요;좀 천천히 말씀해 주세요;조금만 천천히요|repair slower
|영어 할 줄 아세요?;영어로 말해 주세요|repair english
|단골이 뭐예요?;"단골"이 무슨 뜻이에요?;단골이 무슨 뜻이에요|repair meaning "단골"
# love and children
|사랑해요;사랑해|love
|저랑 결혼해 줄래요?;나랑 결혼해 줄래?;우리 결혼하자|propose
|주말에 저랑 데이트할래요?|ask_out act.date who=us when=time.weekend
|울지 마;괜찮아, 울지 마.|comfort / yes / tell feeling.fine who=me | comfort
|왜 울어?|ask why? act.cry who=you
|손 씻어|request act.wash who=you what=body.hand
|생일 축하해요!;생일 축하해|congratulate for event.birthday who=you
`;

describe('what the player typed', () => {
  let n = 0;
  for (const l of CASES.split('\n')) {
    if (!l || l[0] === '#') continue; const i = l.indexOf('|'), j = l.indexOf('|', i + 1), place = (l.slice(0, i) || null) as PlaceKind | null, want = l.slice(j + 1).split(' / ');
    for (const t of l.slice(i + 1, j).split(';')) { n++; test(`${place ?? 'street'}: ${t}`, () => expect(want).toContain(brief(read(t, place)))); }
  }
  test('there are hundreds of them', () => expect(n).toBeGreaterThan(280));
});

describe('mistakes', () => {
  const slips = (t: string, k: PlaceKind | null = 'restaurant') => read(t, k).slips.map(s => `${s.kind}: ${s.got} > ${s.better}`);
  test('the wrong number is the number', () => { expect(brief(read('커피 네 잔 주세요', 'cafe'))).toContain('×4'); expect(slips('커피 네 잔 주세요')).toEqual([]); });
  test('a wrong counter is understood and noted', () => { expect(brief(read('책 두 마리 주세요', 'books'))).toBe('order item.book×2'); expect(slips('책 두 마리 주세요')).toEqual(['counter: 마리 > 권']); });
  test('what people say at any counter is no mistake', () => { for (const t of ['맥주 두 개 주세요', '커피 두 개 주세요', '파전 한 장 주세요', '라면 세 개 주세요', '생수 두 개 주세요', '네, 제가 맡을게요', '자장가 불러 줄게']) expect(slips(t), t).toEqual([]); });
  test('하나 before a counter', () => expect(slips('커피 둘 잔 주세요')).toEqual(['number: 둘 잔 > 두 잔']));
  test('Chinese numbers with 잔', () => expect(slips('커피 이 잔 주세요')).toEqual(['number: 이 잔 > 두 잔']));
  test('a particle that ignores the final consonant', () => expect(slips('비빔밥를 주세요')).toEqual(['particle: 비빔밥를 > 비빔밥을']));
  test('spelling', () => expect(slips('감기약 주세여')).toEqual(['spelling: 세여 > 세요']));
  test('clean sentences have no slips', () => { for (const t of ['김치찌개 하나 주세요', '화장실이 어디예요?', '저는 미국에서 왔어요', '내일 세 시에 만나요', '머리가 아파요', '사과를 세 개 주세요', '오늘 아파서 못 가요']) expect(slips(t)).toEqual([]); });
  test('casual speech to a stranger is a slip of register', () => { const w = { ref: () => null, casualIsFine: () => false }; expect(read('물 줘', 'restaurant', null, w).slips).toMatchObject([{ kind: 'register', better: '물 주세요' }]); expect(read('물 주세요', 'restaurant', null, w).slips).toEqual([]); });
  test('nonsense is not understood', () => { for (const t of ['쀍뛟 꿹', 'asdf qwer', '???', '', '   ', '뷁뷁뷁', '😀']) { const m = read(t); expect(m.clarity).toBeLessThan(0.35); } });
});

describe('manner', () => {
  const m = (t: string) => read(t, 'cafe').manner;
  test('levels', () => { expect(m('커피 주세요').level).toBe('polite'); expect(m('커피 주십시오').level).toBe('formal'); expect(m('커피 줘').level).toBe('casual'); expect(m('커피 두 잔').level).toBe('unmarked'); });
  test('courtesy rises with softeners', () => { expect(m('커피 한 잔 주시겠어요?').courtesy).toBeGreaterThan(m('커피 한 잔 주세요').courtesy); expect(m('커피 줘').courtesy).toBeLessThan(0); expect(m('꺼져').courtesy).toBe(-1); });
  test('titles', () => expect(m('사장님, 커피 한 잔 주세요').address).toBe('사장님'));
});

describe('the last thing said decides', () => {
  const after = (act: Parameters<typeof meaning>[0], t: string) => brief(read(t, 'cafe', meaning(act)));
  test('괜찮아요', () => { expect(after({ act: 'apologize' }, '괜찮아요')).toBe('forgive'); expect(after({ act: 'offer', prop: { pred: 'act.give' } }, '괜찮아요')).toBe('decline'); expect(after({ act: 'thank' }, '괜찮아요')).toBe('accept'); });
  test('좋아요', () => { expect(after({ act: 'invite', prop: { pred: 'act.go' } }, '좋아요')).toBe('accept'); expect(after({ act: 'invite', prop: { pred: 'act.go' } }, '네, 좋아요!')).toMatch(/yes|accept/); });
  test('두 병 더 주세요 is more of the same', () => { const water = { act: 'order', lines: [{ what: { ref: 'kind', concept: 'drink.water' }, qty: { n: 1 }, mods: [] }] } as const; expect(after(structuredClone(water) as never, '두 병 더 주세요')).toBe('order drink.water×2'); expect(after(structuredClone(water) as never, '네 개요')).toBe('order drink.water×4'); });
  test('얼마예요 is about what was just offered', () => expect(after({ act: 'offer', prop: { pred: 'act.give', what: { ref: 'kind', concept: 'item.painkiller' } } }, '얼마예요?')).toBe('ask_price item.painkiller'));
  test('아니에요', () => expect(after({ act: 'thank' }, '아니에요')).toBe('accept'));
});
