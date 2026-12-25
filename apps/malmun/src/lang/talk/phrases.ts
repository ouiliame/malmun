import type { Lang, Person } from '../../core';
import { tailOf } from '../ko/hangul';

/** Lines that mean more, at the moment they are said, than their words: the English under the player's own line. */
export function meant(text: string, lang: Lang, owes: boolean): string | null {
  const t = text.toLowerCase().replace(/[’]/g, "'").replace(/[.?!,…]+/g, ' ').replace(/ +/g, ' ').trim();
  if (lang === 'ko') return /^(네 )?(그게|이게) (다예요|전부예요)$|^(네 )?(그거|이거)면 (돼요|됐어요)$/.test(t) ? 'That’s all.' : /^버스 ?정류장(이|은)? 어디(예요|야|있어요|에 있어요)$/.test(t) ? 'Where is the bus stop?' : /^(지금 )?뭐 ?하고 있(어|어요|으세요)$/.test(t) ? 'What are you doing?' : /^(우리 )?같이 밥 먹(을래|을래요|을까|을까요)$/.test(t) ? 'Shall we eat together?' : /^노래 잘(해|해요|하세요)$/.test(t) ? 'Do you sing well?' : /보여요?$/.test(t) && /피곤/.test(t) ? 'You look tired.' : owes && /^(네 )?(여기요|여기 있어요|여기 있습니다|자 여기요)$/.test(t) ? 'Here you go.' : null;
  const all = /^(?:(non|oui) )?(?:ce sera|c'est|ça sera|ca sera) tout(?: pour (?:moi|aujourd'hui))?( merci)?$/.exec(t); if (all) return `${all[1] ? (all[1] === 'non' ? 'No, that’s all' : 'Yes, that’s all') : 'That’s all'}${all[2] ? ', thank you' : ''}.`;
  const say = ([[/^(bonjour )?(où est|où se trouve) la poste$/, 'Where is the post office?'], [/^(je peux|est-ce que je peux|on peut) prendre (une |des |en )?photos?$/, 'May I take a picture?'], [/(faire|feriez|faites) un (petit )?(effort|geste)( sur le prix)?$/, 'Could you come down a little?'], [/^quoi de neuf( dans le quartier| ici)?$/, 'What’s new?'], [/^(vous avez|tu as|t'as) l'air fatiguée?$/, 'You look tired.'], [/^(vous chantez|tu chantes) bien$/, 'Do you sing well?']] as const).find(x => x[0].test(t)); if (say) return say[1];
  return owes && /^(voilà|voila|tenez|tiens)$/.test(t) ? 'Here you go.' : /^(oui |d'accord )?je signe$/.test(t) ? 'Yes, I’ll sign.' : null;
}

/** Ready lines for keeping a conversation going: not catching something, waiting, giving up. [polite, casual, English] */
type Two = [polite: string, casual: string, en: string];
export const REPAIR = {
  ko: {
    what: ['네? 뭐라고 하셨어요?', '응? 뭐라고?', 'Sorry? What did you say?'],
    lost: ['죄송해요, 잘 못 알아들었어요. 천천히 말씀해 주시겠어요?', '미안, 못 알아들었어. 천천히 말해 줄래?', 'Sorry, I didn’t catch that. Could you say it slowly?'],
    show: ['손으로 가리켜 보세요.', '손으로 가리켜 봐.', 'Try pointing at it.'],
    give_up: ['죄송하지만 잘 모르겠어요. 제가 좀 바빠서요.', '미안, 잘 모르겠다. 나 좀 바빠서.', 'I’m sorry, I don’t understand, and I’m a little busy.'],
    word: ['“%”{이}요? 그게 뭐예요?', '“%”? 그게 뭐야?', '“%”? What’s that?'],
    guess: ['“%”, 이 말씀이세요?', '“%”, 이 말이야?', 'Do you mean “%”?'],
    not_that: ['아, 그럼 다시 한번 말씀해 주세요.', '아, 그럼 다시 말해 줘.', 'Ah. Then please say it again.'],
    slow: ['네, 천천히 말할게요.', '응, 천천히 말할게.', 'All right, I’ll speak slowly.'],
    no_english: ['제가 영어를 잘 못해요.', '나 영어 잘 못해.', 'I don’t speak much English.'],
    nothing: ['저 아직 아무 말도 안 했는데요.', '나 아직 아무 말도 안 했는데.', 'I haven’t said anything yet.'],
    mean: ['“%”{이}요? 잠깐만요, 이런 뜻이에요.', '“%”? 잠깐만, 이런 뜻이야.', '“%”? One moment, it means this.'],
    recast: ['이렇게 말하면 돼요. “%”', '이렇게 말하면 돼. “%”', 'You can say it like this: “%”'],
    fine: ['네, 맞아요. 잘하시네요.', '응, 맞아. 잘하네.', 'Yes, that’s right. You speak well.'],
    yes: ['네?', '왜?', 'Yes?'],
    help: ['뭐 찾으시는 거 있으세요?', '뭐 찾아?', 'Are you looking for something?'],
    time: ['천천히 하세요.', '천천히 해.', 'Take your time.'],
    off: ['그럼 저는 이만 가 볼게요.', '그럼 나 먼저 갈게.', 'Well, I’ll be going.'],
    call_me: ['필요하시면 부르세요.', '필요하면 불러.', 'Call me if you need anything.'],
    go_on: ['아, 네, 말씀하세요.', '어, 말해.', 'Oh, go ahead.'],
    just_left: ['어, 그냥 가시네.', '야, 그냥 가?', 'Oh. Just leaving, then.'],
    bye: ['안녕히 가세요.', '잘 가.', 'Goodbye.'],
    better: ['그런데 말이 많이 느셨네요!', '근데 말 많이 늘었네!', 'Your Korean has really improved, by the way!'],
    bonjour: ['안녕하세요.', '안녕.', 'Hello.'],
  },
  fr: {
    what: ['Pardon ? Vous pouvez répéter ?', 'Pardon ? Tu peux répéter ?', 'Sorry? Could you say that again?'],
    lost: ['Excusez-moi, je n’ai pas compris. Plus lentement, s’il vous plaît ?', 'Excuse-moi, je n’ai pas compris. Plus lentement ?', 'Sorry, I didn’t understand. More slowly, please?'],
    show: ['Montrez-moi, ce sera plus simple.', 'Montre-moi, ce sera plus simple.', 'Show me, it’ll be easier.'],
    give_up: ['Je suis désolé{e}, je ne comprends pas, et on m’attend.', 'Désolé{e}, je ne comprends pas, et on m’attend.', 'I’m sorry, I don’t understand, and someone’s waiting for me.'],
    word: ['« % » ? Comment ça ?', '« % » ? Comment ça ?', '“%”? How do you mean?'],
    guess: ['Vous voulez dire « % » ?', 'Tu veux dire « % » ?', 'Do you mean “%”?'],
    not_that: ['Ah. Alors, redites-moi ?', 'Ah. Redis-moi ?', 'Ah. Tell me again?'],
    slow: ['Oui, bien sûr.', 'Oui, pardon.', 'Yes, of course.'],
    no_english: ['Désolé{e}, je ne parle pas anglais.', 'Désolé{e}, je ne parle pas anglais.', 'Sorry, I don’t speak English.'],
    nothing: ['Mais je n’ai encore rien dit !', 'Mais je n’ai encore rien dit !', 'But I haven’t said anything yet!'],
    mean: ['« % » ? Attendez, je vous montre.', '« % » ? Attends, je te montre.', '“%”? Wait, I’ll show you.'],
    recast: ['On dit plutôt : « % »', 'On dit plutôt : « % »', 'We’d say it like this: “%”'],
    fine: ['Oui, c’est bien ça.', 'Oui, c’est ça.', 'Yes, that’s right.'],
    yes: ['Oui ?', 'Oui ?', 'Yes?'],
    help: ['Je peux vous aider ?', 'Je peux t’aider ?', 'Can I help you?'],
    time: ['Prenez votre temps.', 'Prends ton temps.', 'Take your time.'],
    off: ['Bon, je vous laisse. Au revoir.', 'Bon, je te laisse. À plus tard.', 'Right, I’ll leave you to it. Goodbye.'],
    call_me: ['Je vous laisse regarder.', 'Je te laisse regarder.', 'I’ll let you look around.'],
    go_on: ['Oui, allez-y.', 'Oui, vas-y.', 'Yes, go ahead.'],
    just_left: ['Eh bien… au revoir.', 'Bon… salut, hein.', 'Well… goodbye, then.'],
    bye: ['Au revoir.', 'Salut.', 'Goodbye.'],
    better: ['Dites donc, votre français a fait des progrès !', 'Dis donc, ton français a fait des progrès !', 'I must say, your French has improved!'],
    bonjour: ['Bonjour.', 'Salut.', 'Hello.'],
  },
} satisfies Record<Lang, Record<string, Two>>;
export type RepairKey = keyof (typeof REPAIR)['ko'];

export function phrase(lang: Lang, key: RepairKey, by: Person, casual: boolean, fill = '', fillEn = fill): { text: string; en: string } {
  const t = REPAIR[lang][key] as Two, mark = (s: string, w: string) => s.replace('%', () => w.trim().replace(/\.$/, ''));
  return { text: mark(t[casual ? 1 : 0], fill).replace('{이}', tailOf(fill.trim()) ? '이' : '').replace(/\{e\}/g, by.sex === 'f' ? 'e' : ''), en: mark(t[2], fillEn) };
}
