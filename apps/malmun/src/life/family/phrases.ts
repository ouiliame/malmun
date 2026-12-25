import { dateOf, DAY, type GameTime, type Lang, type LocalText } from '../../core';

/** Lines people say at the turning points of a life together. Each has a familiar and a polite form.
 *  Korean: 반말 and 해요체. French: tu and vous. */
export interface Fill { /** Speaker is a woman. */ f?: boolean; /** The one spoken to is a woman. */ yf?: boolean; day?: string; hour?: string; place?: string; name?: string; what?: string; other?: string; /** The same, in English words. */ E?: Omit<Fill, 'E'> }
type Line = [casual: string, polite: string, en: string];
type Make = (x: Fill) => Line;
const e = (f?: boolean) => (f ? 'e' : '');

/** Does the last syllable end in a consonant? */
export const batchim = (s: string): boolean => { const c = s.charCodeAt(s.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 > 0; };
export const josa = (s: string, closed: string, open: string): string => s + (batchim(s) ? closed : open);
/** 서연아, 시우야. */
export const call = (given: string): string => josa(given, '아', '야');
/** 서연이, 시우: how elders name someone younger. */
export const fond = (given: string): string => (batchim(given) ? given + '이' : given);

const KO: Record<string, Make> = {
  date_yes: x => [`좋아. ${x.day} ${x.hour}에 ${x.place}에서 보자.`, `좋아요. ${x.day} ${x.hour}에 ${x.place}에서 봐요.`, ''],
  date_not_yet: () => ['음… 우리 아직 잘 모르잖아. 천천히 친해지자.', '음… 아직 서로 잘 모르잖아요. 천천히 알아 가면 좋겠어요.', ''],
  date_taken: () => ['미안, 만나는 사람 있어.', '죄송해요, 만나는 사람이 있어요.', ''],
  date_you_taken: () => ['너 만나는 사람 있잖아.', '만나는 분 있으시잖아요.', ''],
  date_no_spark: () => ['고마운데, 난 그런 마음은 아니야.', '마음은 고마운데, 저는 그런 마음은 아니에요.', ''],
  date_young: () => ['네? 저 그만 가 볼게요.', '네? 저 그만 가 볼게요.', ''],
  date_hurt: () => ['우리 그 얘기부터 하자.', '그 얘기부터 해야 할 것 같아요.', ''],
  ask_date: x => [`${x.day} ${x.hour}에 시간 있어? ${x.place}에서 만날까?`, `${x.day} ${x.hour}에 시간 있으세요? ${x.place}에서 만날까요?`, ''],
  date_greet: () => ['왔어? 나도 방금 왔어.', '오셨어요? 저도 방금 왔어요.', ''],
  date_late: () => ['늦었네. 무슨 일 있었어?', '좀 늦으셨네요. 무슨 일 있었어요?', ''],
  date_family: () => ['가족끼리 무슨 소리야!', '가족끼리 무슨 말씀이세요!', ''],
  where_are_you: () => ['어디야? 나 도착했어.', '어디세요? 저는 도착했어요.', ''],
  sick_off: () => ['미안, 오늘 몸이 안 좋아서 못 나가겠어. 다음에 보자.', '죄송해요, 오늘 몸이 안 좋아서 못 나갈 것 같아요. 다음에 봬요.', ''],
  kid_home: x => [`${x.day} ${x.hour}에 집에 갈게요. 같이 저녁 먹어요.`, `${x.day} ${x.hour}에 집에 갈게요. 같이 저녁 먹어요.`, ''],
  home_small: () => ['우리 이제 집이 좀 좁지 않아? 더 큰 데 알아보자.', '우리 이제 집이 좀 좁지 않아요? 더 큰 데 알아봐요.', ''],
  wedding_off: () => ['…알았어. 결혼식은 없던 걸로 하자. 나중에 다시 얘기해.', '…알겠어요. 결혼식은 없던 걸로 해요. 나중에 다시 얘기해요.', ''],
  see_you: x => [`알았어. ${x.day} ${x.hour}에 봐.`, `네, ${x.day} ${x.hour}에 봬요.`, ''],
  too_bad: () => ['아쉽다. 그럼 다음에.', '아쉽네요. 그럼 다음에 봬요.', ''],
  love_yes: () => ['나도 사랑해.', '저도 사랑해요.', ''],
  like_yes: () => ['나도 좋아해.', '저도 좋아해요.', ''],
  love_soon: () => ['고마워. 근데 나는 시간이 조금 더 필요해.', '고마워요. 근데 저는 시간이 조금 더 필요해요.', ''],
  love_say: () => ['있잖아, 나 너 좋아해. 많이.', '있잖아요, 저 좋아해요. 많이요.', ''],
  flirt_back: () => ['뭐야, 갑자기. 기분은 좋네.', '갑자기 왜 그러세요. 기분은 좋네요.', ''],
  flirt_flat: () => ['하하, 고마워.', '아, 네. 감사합니다.', ''],
  flirt_stop: () => ['그런 말은 이제 그만해 줘.', '그런 말씀은 이제 안 하셨으면 좋겠어요.', ''],
  marry_yes: () => ['응. 우리 결혼하자.', '네. 우리 결혼해요.', ''],
  marry_time: () => ['나도 생각은 있어. 근데 아직은 좀 일러.', '저도 생각은 있어요. 근데 아직은 좀 일러요.', ''],
  marry_parents: () => ['좋은데, 우리 부모님부터 만나자.', '좋은데, 저희 부모님부터 봬요.', ''],
  marry_hurt: () => ['우리 아직 풀어야 할 게 있잖아.', '우리 아직 풀어야 할 게 있잖아요.', ''],
  marry_never: () => ['난 결혼 생각은 없어. 그래도 너랑 계속 있고 싶어.', '저는 결혼 생각은 없어요. 그래도 계속 같이 있고 싶어요.', ''],
  marry_not_yet: () => ['결혼? 우리 사귀는 사이도 아니잖아.', '결혼이요? 우리 사귀는 사이도 아니잖아요.', ''],
  ask_marry: () => ['우리 결혼할까?', '우리 결혼할까요?', ''],
  parents_come: x => [`${x.day} ${x.hour}에 우리 부모님 댁에 같이 갈래? 너 보고 싶으시대.`, `${x.day} ${x.hour}에 저희 부모님 댁에 같이 가실래요? 뵙고 싶어 하세요.`, ''],
  elder_welcome: () => ['어서 와요. 오느라 고생했어요.', '어서 와요. 오느라 고생했어요.', ''],
  elder_job: () => ['그래, 무슨 일 해요?', '그래, 무슨 일 해요?', ''],
  elder_home: () => ['사는 데는 어디예요?', '사는 데는 어디예요?', ''],
  elder_met: () => ['우리 애랑은 어떻게 만났어요?', '우리 애랑은 어떻게 만났어요?', ''],
  elder_food: () => ['음식은 입에 맞아요?', '음식은 입에 맞아요?', ''],
  elder_good: () => ['그렇구나. 많이 들어요.', '그렇구나. 많이 들어요.', ''],
  elder_hm: () => ['음… 그래요.', '음… 그래요.', ''],
  elder_banmal: () => ['어른한테는 그렇게 말하는 거 아니에요.', '어른한테는 그렇게 말하는 거 아니에요.', ''],
  elder_bless: x => [`우리 ${fond(x.name ?? '애')}, 잘 부탁해요.`, `우리 ${fond(x.name ?? '애')}, 잘 부탁해요.`, ''],
  elder_wait: () => ['글쎄, 좀 더 두고 봅시다.', '글쎄, 좀 더 두고 봅시다.', ''],
  hurt_stood_up: () => ['나 한참 기다렸어. 왜 안 왔어?', '한참 기다렸어요. 왜 안 오셨어요?', ''],
  hurt_chores: () => ['요즘 집안일을 나만 하는 것 같아.', '요즘 집안일을 저만 하는 것 같아요.', ''],
  hurt_forgot_day: () => ['어제 무슨 날이었는지 알아?', '어제 무슨 날이었는지 아세요?', ''],
  hurt_words: () => ['그 말은 좀 심했어. 나 속상했어.', '그 말씀은 좀 심했어요. 저 속상했어요.', ''],
  hurt_absent: () => ['요즘 얼굴 보기 힘드네. 나 좀 서운해.', '요즘 얼굴 보기 힘드네요. 저 좀 서운해요.', ''],
  hurt_promise: () => ['한다고 약속했잖아.', '하신다고 약속하셨잖아요.', ''],
  hurt_lie: () => ['왜 사실대로 말 안 했어?', '왜 사실대로 말씀 안 하셨어요?', ''],
  sorry_what: () => ['뭐가 미안한데?', '뭐가 미안하신데요?', ''],
  sorry_ok: () => ['알았어. 그렇게 말해 줘서 고마워.', '알겠어요. 그렇게 말해 줘서 고마워요.', ''],
  sorry_show: () => ['말로만 하지 말고.', '말로만 하지 마시고요.', ''],
  sorry_none: () => ['뭘. 괜찮아.', '아니에요. 괜찮아요.', ''],
  made_up: () => ['이제 됐어. 우리 밥 먹자.', '이제 됐어요. 우리 밥 먹어요.', ''],
  end_say: () => ['우리 그만 만나자. 많이 생각했어.', '우리 그만 만나요. 많이 생각했어요.', ''],
  end_hear: () => ['…그래. 잘 지내.', '…그래요. 잘 지내세요.', ''],
  live_yes: () => ['좋아. 같이 살자.', '좋아요. 같이 살아요.', ''],
  live_space: () => ['아직은 혼자 지내는 게 편해.', '아직은 혼자 지내는 게 편해요.', ''],
  live_place: () => ['둘이 살 집부터 찾아야겠다.', '둘이 살 집부터 찾아야겠네요.', ''],
  live_share: () => ['좋지. 방세는 반씩 내자.', '좋아요. 방세는 반씩 내요.', ''],
  child_yes: () => ['나도 우리 아이가 있으면 좋겠어.', '저도 우리 아이가 있으면 좋겠어요.', ''],
  child_time: () => ['난 아직 마음의 준비가 안 됐어.', '저는 아직 마음의 준비가 안 됐어요.', ''],
  child_never: () => ['난 아이 생각은 없어. 미안해.', '저는 아이 생각은 없어요. 미안해요.', ''],
  ask_child: () => ['우리 아이 가질까?', '우리 아이 가질까요?', ''],
  child_news: () => ['할 말 있어. 우리 아이가 생겼어!', '할 말 있어요. 우리 아이가 생겼어요!', ''],
  child_adopt: () => ['입양 신청했어. 이제 기다리면 돼.', '입양 신청했어요. 이제 기다리면 돼요.', ''],
  ask_name: () => ['이름은 뭐로 할까?', '이름은 뭐로 할까요?', ''],
  name_ok: x => [`${x.name}… 좋다. 부르기도 좋고.`, `${x.name}… 좋네요. 부르기도 좋고요.`, ''],
  ask_meal: x => [`${x.day} ${x.hour}에 우리 집에서 밥 먹을래?`, `${x.day} ${x.hour}에 저희 집에서 식사하실래요?`, ''],
  ask_holiday: x => [`${x.what}에 혼자 있지 말고 우리 집에 와.`, `${x.what}에 혼자 계시지 말고 저희 집에 오세요.`, ''],
  family_holiday: x => [`${x.what}에는 ${x.hour}까지 와. 다 모여.`, `${x.what}에는 ${x.hour}까지 오세요. 다 모여요.`, ''],
  host_welcome: () => ['어서 와! 배고프지?', '어서 오세요. 배고프시죠?', ''],
  gift: () => ['뭘 이런 걸 다. 고마워.', '뭘 이런 걸 다 사 오셨어요. 고맙습니다.', ''],
  birthday_yours: () => ['생일 축하해!', '생일 축하해요!', ''],
  chore_ok: () => ['응, 내가 할게.', '네, 제가 할게요.', ''],
  chore_no: () => ['지난번에도 내가 했잖아. 오늘은 네 차례야.', '지난번에도 제가 했잖아요. 오늘은 부탁드려요.', ''],
  casual_ask: () => ['우리 말 놓을까?', '우리 이제 말 놓을까요?', ''],
  casual_yes: () => ['그래, 편하게 하자!', '그래, 편하게 하자!', ''],
  parent_weak: x => [`${x.other}가 요즘 많이 편찮으셔.`, `${x.other}가 요즘 많이 편찮으세요.`, ''],
  parent_gone: x => [`${x.other}가 돌아가셨어.`, `${x.other}가 돌아가셨어요.`, ''],
  ask_wedding: x => [`우리 ${x.day} ${x.hour}에 결혼해. 꼭 와!`, `저희 ${x.day} ${x.hour}에 결혼해요. 꼭 오세요.`, ''],
  mourn_thanks: () => ['와 줘서 고마워.', '와 주셔서 고맙습니다.', ''],
  kid_what: () => ['이거 뭐야?', '이거 뭐야?', ''], kid_why: () => ['왜?', '왜?', ''], kid_hungry: () => ['배고파!', '배고파!', ''], kid_play: () => ['나랑 놀자!', '나랑 놀자!', ''],
  kid_hold: () => ['안아 줘.', '안아 줘.', ''], kid_scared: () => ['무서워. 같이 자자.', '무서워. 같이 자자.', ''], kid_late: () => ['왜 이제 왔어? 나 혼자 남았단 말이야.', '왜 이제 왔어? 나 혼자 남았단 말이야.', ''],
  kid_school: x => [`오늘 학교에서 ${x.what} 배웠어.`, `오늘 학교에서 ${x.what} 배웠어.`, ''], kid_better: () => ['이제 괜찮아.', '이제 괜찮아.', ''], kid_yay: () => ['와, 신난다!', '와, 신난다!', ''],
  kid_correct: x => [`‘${x.other}’ 아니고 ‘${x.what}’!`, `‘${x.other}’ 아니고 ‘${x.what}’!`, ''], teen_fine: () => ['알았어, 알았어.', '알았어, 알았어.', ''], teen_room: () => ['나 방에 있을게.', '나 방에 있을게.', ''],
  teen_real: () => ['있잖아, 나 고민 있어. 들어 줄래?', '있잖아, 나 고민 있어. 들어 줄래?', ''], grown: () => ['지금까지 키워 주셔서 고맙습니다.', '지금까지 키워 주셔서 고맙습니다.', ''],
};
const FR: Record<string, Make> = {
  date_yes: x => [`Avec plaisir. ${cap(x.day)} à ${x.hour}, devant « ${x.place} » ?`, `Avec plaisir. ${cap(x.day)} à ${x.hour}, devant « ${x.place} » ?`, `Yes. ${cap(x.day)}, ${x.hour}, at ${x.place}.`],
  date_not_yet: () => ['On se connaît à peine. On prend le temps ?', 'On se connaît à peine. Prenons le temps, vous voulez bien ?', 'We hardly know each other yet. Let’s take our time.'],
  date_taken: x => [`Désolé${e(x.f)}, j’ai quelqu’un.`, `Je suis désolé${e(x.f)}, j’ai quelqu’un.`, 'Sorry, I’m seeing someone.'],
  date_you_taken: () => ['Mais… tu as déjà quelqu’un.', 'Mais… vous avez déjà quelqu’un.', 'But you’re already with someone.'],
  date_no_spark: () => ['C’est gentil, mais ce n’est pas réciproque.', 'C’est gentil, mais ce n’est pas réciproque.', 'That’s kind, but I don’t feel that way.'],
  date_young: () => ['Euh… je dois y aller.', 'Euh… je dois y aller.', 'Er, I have to go.'],
  date_hurt: () => ['Il faut d’abord qu’on parle de l’autre jour.', 'Il faudrait d’abord qu’on parle de l’autre jour.', 'We should talk about the other day first.'],
  ask_date: x => [`Tu es libre ${x.day} à ${x.hour} ? On se retrouve devant « ${x.place} » ?`, `Vous êtes libre ${x.day} à ${x.hour} ? On se retrouve devant « ${x.place} » ?`, `Are you free ${x.day} at ${x.hour}? Shall we meet at ${x.place}?`],
  date_greet: () => ['Ah, te voilà ! Je viens d’arriver.', 'Ah, vous voilà ! Je viens d’arriver.', 'There you are! I just got here.'],
  date_late: () => ['Tu es en retard. Il s’est passé quelque chose ?', 'Vous êtes en retard. Il s’est passé quelque chose ?', 'You’re late. Did something happen?'],
  date_family: () => ['Mais enfin, on est de la même famille !', 'Mais enfin, on est de la même famille !', 'But we’re family!'],
  where_are_you: x => [`T’es où ? Je suis arrivé${e(x.f)}.`, `Vous êtes où ? Je suis arrivé${e(x.f)}.`, 'Where are you? I’m here already.'],
  sick_off: x => [`Je suis désolé${e(x.f)}, je suis malade aujourd’hui. On remet ça ?`, `Je suis désolé${e(x.f)}, je suis malade aujourd’hui. On remet ça ?`, 'I’m sorry, I’m ill today and can’t come. Another time?'],
  kid_home: x => [`Je passe à la maison ${x.day} à ${x.hour}. On dîne ensemble ?`, `Je passe à la maison ${x.day} à ${x.hour}. On dîne ensemble ?`, `I’ll come home ${x.day} at ${x.hour}. Shall we have supper together?`],
  home_small: () => ['On est un peu à l’étroit, non ? Il faudrait chercher plus grand.', 'On est un peu à l’étroit, non ? Il faudrait chercher plus grand.', 'It’s getting cramped here, isn’t it? We should look for something bigger.'],
  wedding_off: () => ['… D’accord. On annule le mariage. On en reparlera.', '… D’accord. On annule le mariage. On en reparlera.', '…All right. We’ll call the wedding off. We can talk about it again.'],
  see_you: x => x.day === 'aujourd’hui' ? ['Super. À tout à l’heure !', 'Très bien. À tout à l’heure.', 'Good. See you later today.'] : [`Super. À ${x.day}, ${x.hour} !`, `Très bien. À ${x.day}, ${x.hour}.`, `Good. See you ${x.day} at ${x.hour}.`],
  too_bad: () => ['Dommage. Une autre fois, alors.', 'Dommage. Une autre fois, alors.', 'A pity. Another time, then.'],
  love_yes: () => ['Moi aussi, je t’aime.', 'Moi aussi, je vous aime.', 'I love you too.'],
  like_yes: () => ['Toi aussi, tu me plais.', 'Vous me plaisez aussi.', 'I like you too.'],
  love_soon: () => ['Ça me touche. Mais il me faut encore un peu de temps.', 'Ça me touche. Mais il me faut encore un peu de temps.', 'That means a lot. I need a little more time.'],
  love_say: () => ['Il faut que je te dise… je suis bien avec toi. Vraiment bien.', 'Il faut que je vous dise… je suis bien avec vous. Vraiment bien.', 'I have to tell you: I’m happy with you. Really happy.'],
  flirt_back: () => ['Dis donc ! Continue, ça me plaît.', 'Eh bien ! Vous savez parler aux gens.', 'Well! I don’t mind that at all.'],
  flirt_flat: () => ['Ha, merci.', 'Ah… merci.', 'Ha, thanks.'],
  flirt_stop: () => ['Arrête, s’il te plaît. Ça me gêne.', 'Arrêtez, s’il vous plaît. Ça me gêne.', 'Please stop. It makes me uncomfortable.'],
  marry_yes: () => ['Oui. Mille fois oui.', 'Oui. Mille fois oui.', 'Yes. A thousand times yes.'],
  marry_time: () => ['J’y pense aussi. Mais c’est un peu tôt, non ?', 'J’y pense aussi. Mais c’est un peu tôt, non ?', 'I think about it too. But it’s a little early.'],
  marry_parents: () => ['J’aimerais. Mais viens d’abord rencontrer mes parents.', 'J’aimerais. Mais venez d’abord rencontrer mes parents.', 'I’d like that. But first come and meet my parents.'],
  marry_hurt: () => ['Pas tant qu’on n’a pas réglé cette histoire.', 'Pas tant qu’on n’a pas réglé cette histoire.', 'Not while that is still between us.'],
  marry_never: () => ['Le mariage, ce n’est pas pour moi. Mais je veux rester avec toi.', 'Le mariage, ce n’est pas pour moi. Mais je veux rester avec vous.', 'Marriage isn’t for me. But I want to stay with you.'],
  marry_not_yet: () => ['Se marier ? Mais on n’est même pas ensemble !', 'Se marier ? Mais nous ne sommes même pas ensemble !', 'Marry? We’re not even together!'],
  ask_marry: () => ['Et si on se mariait ?', 'Et si on se mariait ?', 'What if we got married?'],
  parents_come: x => [`Tu viens dîner chez mes parents ${x.day} à ${x.hour} ? Ils ont envie de te rencontrer.`, `Vous venez dîner chez mes parents ${x.day} à ${x.hour} ? Ils ont envie de vous rencontrer.`, `Will you come to dinner at my parents’ ${x.day} at ${x.hour}? They want to meet you.`],
  elder_welcome: () => ['Entrez, entrez ! On nous a beaucoup parlé de vous.', 'Entrez, entrez ! On nous a beaucoup parlé de vous.', 'Come in, come in! We’ve heard a lot about you.'],
  elder_job: () => ['Et vous faites quoi, dans la vie ?', 'Et vous faites quoi, dans la vie ?', 'And what do you do for a living?'],
  elder_home: () => ['Vous habitez où ?', 'Vous habitez où ?', 'Where do you live?'],
  elder_met: () => ['Et vous vous êtes rencontrés comment ?', 'Et vous vous êtes rencontrés comment ?', 'And how did you two meet?'],
  elder_food: () => ['Ça vous plaît ? Reprenez-en !', 'Ça vous plaît ? Reprenez-en !', 'Do you like it? Have some more!'],
  elder_good: () => ['Ah, très bien. Servez-vous, servez-vous.', 'Ah, très bien. Servez-vous, servez-vous.', 'Ah, very good. Help yourself.'],
  elder_hm: () => ['Ah… bon.', 'Ah… bon.', 'Oh… I see.'],
  elder_banmal: () => ['On se tutoie déjà ? Eh bien…', 'On se tutoie déjà ? Eh bien…', 'We’re on “tu” terms already? Well…'],
  elder_bless: x => [`Prenez bien soin de ${x.name}.`, `Prenez bien soin de ${x.name}.`, `Take good care of ${x.name}.`],
  elder_wait: () => ['On verra bien.', 'On verra bien.', 'We shall see.'],
  hurt_stood_up: x => [`Je t’ai attendu${e(x.yf)} longtemps. Pourquoi tu n’es pas venu${e(x.yf)} ?`, `Je vous ai attendu${e(x.yf)} longtemps. Pourquoi vous n’êtes pas venu${e(x.yf)} ?`, 'I waited a long time. Why didn’t you come?'],
  hurt_chores: x => [`J’ai l’impression d’être seul${e(x.f)} à m’occuper de la maison.`, `J’ai l’impression d’être seul${e(x.f)} à m’occuper de la maison.`, 'I feel I’m the only one looking after the house.'],
  hurt_forgot_day: () => ['Tu sais quel jour c’était, hier ?', 'Vous savez quel jour c’était, hier ?', 'Do you know what day it was yesterday?'],
  hurt_words: x => [`Ce que tu m’as dit m’a blessé${e(x.f)}.`, `Ce que vous m’avez dit m’a blessé${e(x.f)}.`, 'What you said hurt me.'],
  hurt_absent: () => ['On ne se voit plus, en ce moment. Tu me manques.', 'On ne se voit plus, en ce moment. Vous me manquez.', 'We never see each other these days. I miss you.'],
  hurt_promise: () => ['Tu avais promis.', 'Vous aviez promis.', 'You promised.'],
  hurt_lie: () => ['Pourquoi tu ne m’as pas dit la vérité ?', 'Pourquoi vous ne m’avez pas dit la vérité ?', 'Why didn’t you tell me the truth?'],
  sorry_what: x => [`Désolé${e(x.yf)} de quoi ?`, `Désolé${e(x.yf)} de quoi ?`, 'Sorry for what?'],
  sorry_ok: () => ['D’accord. Merci de me le dire.', 'D’accord. Merci de me le dire.', 'All right. Thank you for saying it.'],
  sorry_show: () => ['Les excuses, c’est bien. Les actes, c’est mieux.', 'Les excuses, c’est bien. Les actes, c’est mieux.', 'Apologies are good. Doing something about it is better.'],
  sorry_none: () => ['Mais non, ce n’est rien.', 'Mais non, ce n’est rien.', 'Oh, it’s nothing.'],
  made_up: () => ['Allez, c’est oublié. On mange ?', 'Allez, c’est oublié. On mange ?', 'Come on, it’s forgotten. Shall we eat?'],
  end_say: () => ['Je crois qu’on devrait s’arrêter là. J’y ai beaucoup pensé.', 'Je crois qu’on devrait s’arrêter là. J’y ai beaucoup pensé.', 'I think we should stop here. I’ve thought about it a lot.'],
  end_hear: () => ['…D’accord. Prends soin de toi.', '…D’accord. Prenez soin de vous.', '…All right. Take care of yourself.'],
  live_yes: () => ['Oui ! On s’installe ensemble.', 'Oui ! Installons-nous ensemble.', 'Yes! Let’s move in together.'],
  live_space: () => ['Pas encore. J’ai besoin d’avoir mon chez-moi.', 'Pas encore. J’ai besoin d’avoir mon chez-moi.', 'Not yet. I need a place of my own.'],
  live_place: () => ['Il faudrait d’abord trouver un logement pour deux.', 'Il faudrait d’abord trouver un logement pour deux.', 'We’d need to find a place for two first.'],
  live_share: () => ['Ça marche. On partage le loyer.', 'Ça marche. On partage le loyer.', 'Deal. We split the rent.'],
  child_yes: () => ['Moi aussi, j’aimerais qu’on ait un enfant.', 'Moi aussi, j’aimerais qu’on ait un enfant.', 'I’d like us to have a child too.'],
  child_time: x => [`Je ne me sens pas encore prêt${e(x.f)}.`, `Je ne me sens pas encore prêt${e(x.f)}.`, 'I don’t feel ready yet.'],
  child_never: x => [`Je ne veux pas d’enfant. Je suis désolé${e(x.f)}.`, `Je ne veux pas d’enfant. Je suis désolé${e(x.f)}.`, 'I don’t want children. I’m sorry.'],
  ask_child: () => ['Et si on faisait un enfant ?', 'Et si on avait un enfant ?', 'What if we had a child?'],
  child_news: () => ['J’ai quelque chose à te dire. On va avoir un bébé !', 'J’ai quelque chose à vous dire. On va avoir un bébé !', 'I have something to tell you. We’re going to have a baby!'],
  child_adopt: () => ['Le dossier d’adoption est parti. Maintenant, on attend.', 'Le dossier d’adoption est parti. Maintenant, on attend.', 'The adoption papers are in. Now we wait.'],
  ask_name: () => ['On l’appelle comment ?', 'On l’appelle comment ?', 'What shall we call the baby?'],
  name_ok: x => [`${x.name}… Oui, j’aime bien.`, `${x.name}… Oui, j’aime bien.`, `${x.name}… Yes, I like it.`],
  ask_meal: x => [`Tu viens manger à la maison ${x.day} à ${x.hour} ?`, `Vous venez manger à la maison ${x.day} à ${x.hour} ?`, `Will you come and eat at mine ${x.day} at ${x.hour}?`],
  ask_holiday: x => [`Ne reste pas tout${x.yf ? 'e' : ''} seul${e(x.yf)} pour ${x.what}. Viens chez nous !`, `Ne restez pas tout${x.yf ? 'e' : ''} seul${e(x.yf)} pour ${x.what}. Venez chez nous !`, 'Don’t spend the holiday alone. Come to ours!'],
  family_holiday: x => [`Pour ${x.what}, on se retrouve tous à ${x.hour}. Tu viens ?`, `Pour ${x.what}, on se retrouve tous à ${x.hour}. Vous venez ?`, `We’re all meeting at ${x.hour} for the holiday. Are you coming?`],
  host_welcome: () => ['Entre, entre ! Tu as faim ?', 'Entrez, je vous en prie. Vous avez faim ?', 'Come in, come in! Are you hungry?'],
  gift: () => ['Oh, il ne fallait pas ! Merci.', 'Oh, il ne fallait pas ! Merci beaucoup.', 'Oh, you shouldn’t have! Thank you.'],
  birthday_yours: () => ['Joyeux anniversaire !', 'Joyeux anniversaire !', 'Happy birthday!'],
  chore_ok: () => ['Oui, je m’en occupe.', 'Oui, je m’en occupe.', 'Yes, I’ll do it.'],
  chore_no: () => ['C’était déjà moi la dernière fois. À ton tour.', 'C’était déjà moi la dernière fois. À votre tour.', 'It was me last time. Your turn.'],
  casual_ask: () => ['On se tutoie ?', 'On se tutoie ?', 'Shall we say “tu” to each other?'],
  casual_yes: () => ['Parfait, on se tutoie !', 'Parfait, on se tutoie !', 'Great, “tu” it is!'],
  parent_weak: x => [`${x.other} ne va pas bien en ce moment.`, `${x.other} ne va pas bien en ce moment.`, `${cap(x.other)} isn’t well at the moment.`],
  parent_gone: x => [`${x.other} est mort${x.what === 'f' ? 'e' : ''}.`, `${x.other} est décédé${x.what === 'f' ? 'e' : ''}.`, `${cap(x.other)} has died.`],
  ask_wedding: x => [`On se marie ${x.day} à ${x.hour}. Tu viens ?`, `Nous nous marions ${x.day} à ${x.hour}. Vous viendrez ?`, `We’re getting married ${x.day} at ${x.hour}. Will you come?`],
  mourn_thanks: () => ['Merci d’être là.', 'Merci d’être là.', 'Thank you for being here.'],
  kid_what: () => ['C’est quoi, ça ?', 'C’est quoi, ça ?', 'What’s that?'], kid_why: () => ['Pourquoi ?', 'Pourquoi ?', 'Why?'], kid_hungry: () => ['J’ai faim !', 'J’ai faim !', 'I’m hungry!'], kid_play: () => ['Tu joues avec moi ?', 'Tu joues avec moi ?', 'Will you play with me?'],
  kid_hold: () => ['Porte-moi !', 'Porte-moi !', 'Carry me!'], kid_scared: () => ['J’ai peur. Je peux dormir avec toi ?', 'J’ai peur. Je peux dormir avec toi ?', 'I’m scared. Can I sleep with you?'], kid_late: x => [`Pourquoi t’arrives si tard ? J’étais tout${x.f ? 'e' : ''} seul${e(x.f)} !`, '', 'Why are you so late? I was all alone!'],
  kid_school: x => [`Aujourd’hui, à l’école, j’ai appris « ${x.what} ».`, `Aujourd’hui, à l’école, j’ai appris « ${x.what} ».`, `I learned “${x.what}” at school today.`], kid_better: () => ['Ça va mieux.', 'Ça va mieux.', 'I feel better now.'], kid_yay: () => ['Ouais, trop bien !', 'Ouais, trop bien !', 'Yay!'],
  kid_correct: x => [`On dit pas « ${x.other} », on dit « ${x.what} » !`, `On dit pas « ${x.other} », on dit « ${x.what} » !`, `It’s not “${x.other}”, it’s “${x.what}”!`], teen_fine: () => ['Oui, oui, ça va.', 'Oui, oui, ça va.', 'Yeah, yeah, fine.'], teen_room: () => ['Je suis dans ma chambre.', 'Je suis dans ma chambre.', 'I’ll be in my room.'],
  teen_real: () => ['Dis… je peux te parler d’un truc ?', 'Dis… je peux te parler d’un truc ?', 'Hey, can I talk to you about something?'], grown: () => ['Merci pour tout. Vraiment.', 'Merci pour tout. Vraiment.', 'Thank you for everything. Really.'],
};
/** Lines whose naturalness a native speaker should confirm. */
const CHECK: Record<string, string> = { 'ko.elder_banmal': 'Is this how a parent-in-law would put it to a grown stranger?', 'ko.marry_yes': 'Natural as an answer to a proposal?', 'fr.date_no_spark': 'Not too stiff?', 'ko.kid_correct': 'Would a child phrase the correction this way?', 'ko.name_ok': 'Natural?' };

const cap = (s = '') => s.charAt(0).toUpperCase() + s.slice(1);
export type PhraseKey = string;
export function phrase(lang: Lang, key: PhraseKey, casual: boolean, x: Fill = {}): LocalText {
  const make = (lang === 'ko' ? KO : FR)[key]; if (!make) throw new Error(`No line '${key}'`);
  const l = make(x), en = englishOf(lang, key, { ...x, ...x.E }).replace(/([ap]\.m\.)\./g, '$1'), check = CHECK[`${lang}.${key}`];
  return { text: casual ? l[0] : l[1] || l[0], en, ...(check ? { check } : {}) };
}
/** Both languages mean the same thing, so the English is written once, beside the French. */
function englishOf(lang: Lang, key: string, x: Fill): string { if (lang === 'fr') return FR[key](x)[2]; return key === 'elder_food' ? 'Is the food to your taste?' : key === 'made_up' ? 'It’s all right now. Let’s eat.' : key === 'casual_ask' ? 'Shall we drop the polite speech?' : key === 'casual_yes' ? 'Yes, let’s talk like friends!' : key === 'elder_banmal' ? 'That isn’t how one speaks to one’s elders.' : FR[key](x)[2]; }
export const keys = { ko: Object.keys(KO), fr: Object.keys(FR) };

const KO_HOURS = ['열두', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한'], WD = { ko: '월화수목금토일', fr: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'], en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] };
export function dayWord(lang: Lang | 'en', t: GameTime, now: GameTime): string {
  const n = Math.floor(t / DAY) - Math.floor(now / DAY), w = dateOf(t).weekday;
  if (lang === 'ko') return ['오늘', '내일', '모레'][n] ?? `${WD.ko[w]}요일`; if (lang === 'fr') return ['aujourd’hui', 'demain'][n] ?? WD.fr[w]; return ['today', 'tomorrow'][n] ?? WD.en[w];
}
export function hourWord(lang: Lang | 'en', t: GameTime): string {
  const { hour: h, minute: m } = dateOf(t); if (lang === 'fr') return h === 12 && !m ? 'midi' : `${h} h${m ? ` ${String(m).padStart(2, '0')}` : ''}`; if (lang === 'en') return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'a.m.' : 'p.m.'}`;
  return `${h < 6 ? '새벽 ' : h < 12 ? '아침 ' : h === 12 ? '낮 ' : h < 18 ? '오후 ' : '저녁 '}${KO_HOURS[h % 12]} 시${m === 30 ? ' 반' : m ? ` ${m}분` : ''}`;
}
