import type { GistKind, NeedId } from '../contract';
/** Things a small child talks about: how they are said, the concept, the ordinary name, English. First match wins, so longer ones stand first. */
export const THINGS: [RegExp, string, string, string][] = [
  [/바나나\s?우유/, 'drink.banana_milk', '바나나우유', 'banana milk'], [/아이스크림|아스크림/, 'food.ice_cream', '아이스크림', 'ice cream'], [/사탕/, 'food.candy', '사탕', 'sweets'], [/까까|과자/, 'food.snack', '과자', 'a snack'], [/초콜릿|초코/, 'food.chocolate', '초콜릿', 'chocolate'],
  [/빵/, 'food.bread', '빵', 'bread'], [/맘마|밥/, 'food.rice', '밥', 'food'], [/우유/, 'drink.milk', '우유', 'milk'], [/물/, 'drink.water', '물', 'water'], [/주스|쥬스/, 'drink.juice', '주스', 'juice'], [/계란|달걀/, 'food.egg', '계란', 'egg'], [/김치/, 'food.kimchi', '김치', 'kimchi'], [/김밥/, 'food.gimbap', '김밥', 'gimbap'], [/국(?!\s?민)/, 'food.soup', '국', 'soup'], [/귤/, 'food.tangerine', '귤', 'a tangerine'], [/딸기/, 'food.strawberry', '딸기', 'strawberries'], [/떡/, 'food.rice_cake', '떡', 'rice cake'],
  [/유치원|어린이집/, 'place.nursery', '유치원', 'kindergarten'], [/놀이터/, 'place.playground', '놀이터', 'the playground'], [/가게|슈퍼|편의점/, 'place.grocer', '가게', 'the shop'], [/바다/, 'place.sea', '바다', 'the sea'], [/화장실/, 'place.toilet', '화장실', 'the toilet'], [/집/, 'place.home', '집', 'home'],
  [/자동차|빠방|차(?=\s|$|를|가|야|줘)/, 'item.toy_car', '자동차', 'the car'], [/공(?!\s?룡|\s?원)/, 'item.ball', '공', 'the ball'], [/공룡/, 'item.dinosaur', '공룡', 'the dinosaur'], [/인형/, 'item.doll', '인형', 'the doll'], [/그림/, 'item.drawing', '그림', 'a drawing'], [/책/, 'item.book', '책', 'a book'], [/가방/, 'item.bag', '가방', 'the bag'], [/신발/, 'item.shoes', '신발', 'shoes'], [/양말/, 'item.socks', '양말', 'socks'], [/옷/, 'item.clothes', '옷', 'clothes'], [/그네/, 'item.swing', '그네', 'the swing'], [/미끄럼틀/, 'item.slide', '미끄럼틀', 'the slide'],
];
export const NEEDS: [RegExp, NeedId][] = [
  [/쉬|오줌|응가|똥|화장실|쌀 것 같|마려/, 'toilet'], [/배(가)?\s?고파|배고프|맘마/, 'hungry'], [/목(이)?\s?말라|목마르/, 'thirsty'], [/졸려|졸리|피곤|힘들/, 'tired'], [/추워|춥/, 'cold'], [/더워|덥/, 'hot'], [/무서워|무섭/, 'scared'], [/넘어졌|다쳤|피\s?나|까졌|아야/, 'hurt'], [/열\s?나|(배|머리|목)(가|이)?\s?아파|아파|아프|토할/, 'ill'], [/심심|외로|보고\s?싶/, 'lonely'],
];
/** Asked in order; the first that fits is what the child meant. */
export const KINDS: [RegExp, GistKind][] = [
  [/(때렸|뺏었|뺏어|밀었|놀렸|괴롭)/, 'tattle'], [/살려|도와/, 'help'],
  [/왜(?!냐)/, 'ask_why'], [/어디/, 'ask_where'], [/누구|누가/, 'ask_who'], [/언제|몇\s?시/, 'ask_when'], [/뭐|무엇|무슨|뭘/, 'ask_what'],
  [/(해도|가도|먹어도|봐도|놀아도|만져도)\s?돼/, 'permission'], [/사랑해|제일\s?좋아|안아/, 'love'], [/미안|잘못했/, 'sorry'], [/고마워|고맙|감사/, 'thank'],
  [/바보|멍청|싫어해|메롱|못생/, 'mean'], [/하지\s?마|그만|돌려\s?줘|내\s?거/, 'stop'], [/싫어|안\s?(먹|가|할|해|입|잘|씻)|먹기\s?싫|가기\s?싫/, 'refuse'],
  [/놀자|놀아|같이\s?(놀|하)|숨바꼭질|술래/, 'play'], [/같이\s?먹|먹을래\?|너\s?(줄|먹어)|(할머니|엄마|아빠|선생님)\s?(드세요|먹어)|나눠/, 'give'], [/봐\s?봐|이것?\s?(좀\s?)?봐|짜잔/, 'show'],
  [/주세요|줘|먹고\s?싶|먹을래|마실래|갖고\s?싶|사\s?줘|더\s?(줘|주)|할래|하고\s?싶/, 'want'], [/가자|갈래|가고\s?싶|다녀올/, 'go'],
  [/잘\s?자|안녕히|다녀오겠|갈게|내일\s?(봐|만나)|바이/, 'bye'], [/안녕|좋은\s?아침|일어났|다녀왔/, 'greet'], [/예뻐|멋있|멋져|맛있|최고|잘했/, 'praise'],
  [/앉아|기다려|이리\s?와|물어\s?와|엎드려/, 'command'], [/^(응+|네+|예|어+|좋아요?|그래요?|알았어요?)(?=[\s,.!~]|$)/, 'yes'], [/^(아니(야|요|에요)?|안\s?돼요?)(?=[\s,.!~]|$)/, 'no'], [/좋아|슬퍼|화나|재밌|기뻐|속상/, 'feel'], [/^(와+|우와|야호|으앙|엉엉|멍멍|야옹|아+(?=[\s!~.]|$)|랄라|빵빵)/, 'sound'], [/꿈|어제|아까|[었았했갔봤왔꿨]\s?(어|다|대|는데)|있었|이만큼/, 'tell'],
];
