"""Everything that is said, by whom, and the takes to buy. Run it to fetch what is not in takes/ yet."""
from tts import say, effect, spent
V = dict(haru='DGDjWy2CQ8Ishu0meQte',      # Chaemong. One voice from five to thirty-one: only the size of her head changes (shape.py)
         mother='o2pS1Iido98yuDF3M9ij',    # Silver
         mother2='6yh8zsNIy3q3oI4ztsmm',   # Suri, the other candidate
         gran='qNaZx6wRiQJf4VSKTneI',      # Mrs. Kim
         father='BNr4zvrC1bGIdIstzjFQ',    # Harry Kim
         brother='gT64YmObGzsf52kf6Vpk',   # Duri, as a small boy
         man='Ir7oQcBXWiq4oFGROCfj',       # Taemin: the brother at 29, Jiho at 15
         small='rktThUwWbbFcs6j3LkWs',     # Sol, as a child of three
         teacher='7Tms2JpTU4QYeCNp0Gtn', grandpa='PLfpgtLkFW07fDYbUiRJ', grandpa2='5ON5Fnz24cnOozEQfGAm', lady='tKOwOfeYZTLVHTOGQyhR')
L = [ # name, voice, text, takes
 ('m-wake', 'mother', '[calling, tender] 하루야, 일어나!', 3), ('m-bread', 'mother', '[warm, gentle] 빵 먹고 싶어? 자, 여기 빵.', 4), ('m2-bread', 'mother2', '[warm, gentle] 빵 먹고 싶어? 자, 여기 빵.', 4),
 ('m-know', 'mother', '[softly] 빵, 알지?', 3), ('m-kinder', 'mother', '오늘 유치원 갈 거지?', 2), ('m-old-slow', 'mother', '천천히 먹어.', 2),
 ('g-soup', 'gran', '국 뜨거우니까 천천히 먹어.', 2), ('g-aigo', 'gran', '[delighted] 아이고, 내 새끼.', 2), ('g-where', 'gran', '어디 가?', 3), ('g-malmun', 'gran', '[delighted, laughing] 아이고, 말문 트였네!', 3),
 ('f-soy', 'father', '간장 좀 줘요.', 2), ('f-where', 'father', '[warm, amused] 어디 가?', 4), ('f-laugh', 'father', '[laughs heartily] 하하하!', 2),
 ('b-look', 'brother', '할머니, 이거 봐!', 2), ('b-giggle', 'brother', '[giggles quietly] 히히히.', 2), ('b-old-kimchi', 'man', '김치 안 먹어?', 2),
 ('h-bread', 'haru', '[quietly] 빵.', 5), ('h-sit', 'haru', '앉아!', 3), ('h-milk', 'haru', '[surprised] 우유!', 3), ('h-hush', 'haru', '[whispers] 쉿…', 3), ('h-rain', 'haru', '[amazed] 비!', 4),
 ('h-give', 'haru', '줘!', 4), ('h-please', 'haru', '[politely] 주세요.', 3), ('h-pretty', 'haru', '[pleading, whining] 좀 주라.', 4), ('h-no', 'haru', '[shouting angrily] 싫어!', 4),
 ('h-w5', 'haru', '[excited] 빵!', 4), ('h-w8', 'haru', '[cheerful] 빵 사러 가요!', 3), ('h-w11', 'haru', '엄마가 빵 사 오래요.', 3), ('h-w15', 'haru', '[annoyed teenager] 빵 사러 가는 거 아니거든?', 4),
 ('h-w31', 'haru', '[calm, tender, smiling] 아빠가 맨날 몰래 따라오던 그 빵집에, 오늘은 같이 빵 사러 가지.', 4), ('h-dad', 'haru', '[calm, tender, teasing] 아빠, 몰래 따라오지 말고… 오늘은 같이 가. 빵 사러.', 4), ('h-one', 'haru', '[calm] 빵 하나 주세요.', 3), ('h-mum', 'haru', '[warm, gentle] 빵 먹고 싶어? 자, 여기 빵.', 4),
 ('h-fr', 'haru', '[cheerful] Bonjour !', 3), ('s-bread', 'small', '[quietly, shy] 빵.', 5),
 ('p-where', 'grandpa', '[friendly] 어디 가?', 3), ('p2-where', 'grandpa2', '어디 가?', 2), ('l-where', 'lady', '어디 가?', 3), ('j-where', 'man', '[laughing, teasing] 어디 가?', 4),
 ('t-nice', 'teacher', '친구랑 사이좋게 놀아야지.', 1), ('l-shop', 'lady', '어서 오세요!', 1), ('p-shop', 'grandpa2', '골라 보세요, 골라 봐요!', 1),
 ('h-give2', 'haru', '이거 줘!', 4), ('h-rain2', 'haru', '[amazed] 와, 비!', 4),
]
FX = [ # name, prompt, seconds, takes
 ('breath', 'A small child takes one quick breath in through the mouth, very close microphone, dry, no voice, no music', 1.0, 3),
 ('kids', 'A small kindergarten classroom, about six young children playing and murmuring softly, indoors, no music, no clear words', 3.0, 1),
 ('table', 'Breakfast at a low wooden table, metal spoons and chopsticks touching bowls, close, no voices, no music', 4.0, 1),
 ('harbour', 'Small harbour town from high up on a hill in the evening, distant gulls, light wind, one far ship horn, no music, no voices', 5.0, 1),
 ('chew', 'A toddler chewing soft bread, small mouth sounds, close microphone, quiet room, no voice', 3.0, 2),
 ('claps', 'About ten people clapping warmly in a hall, no cheering, no music', 1.5, 1),
 ('noodle', 'Inside a small busy noodle shop at lunch, bowls, broth boiling, chopsticks, no music, no voices', 1.5, 1),
]
if __name__ == '__main__':
    print(sum(len(t)*n for _, _, t, n in L), 'letters if all of it is bought;', spent(), 'spent')
    for n, v, t, k in L:
        for i in range(k):
            try: say(n, V[v], t, take=i)
            except RuntimeError as e: print(n, i, str(e)[:160])
    print(spent(), flush=True)
    for n, t, s, k in FX:
        for i in range(k):
            try: effect(n, t, s, take=i)
            except RuntimeError as e: print(n, i, str(e)[:160])
    print(spent())
