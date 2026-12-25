# 말문

The finished film, December 24, 2026: `out/malmun-trailer.mp4`, and upright `out/malmun-trailer-phone.mp4`. 69.6 seconds at 100 to the minute, the last 0.3 of them black, 26 pictures. How to shoot any of it again is in `README.md`. The times in the headings are those of `film/edit.json`; times inside a table are seconds of the shot unless it says otherwise. Rough pictures of every shot: `out/animatic.mp4`, `out/animatic-sheet.jpg`.

## What has to stay the same from shot to shot

- **Her father's hair** goes white in 11, at 0:42.5, and stays white: 12e, 14 and 16 take it from `DADS_WHITE` in `_film.ts`.
- **Her grandmother** has a perm and a lilac vest in 03 to 05, 11 and 12d, and in the photograph of 14 and 15b.
- **The teacher** of 07b has a ponytail, in 08 too.
- **The family at the last table** is four grown people and a child: her brother is in the wide picture of 16 as well, to the left of her, and is gone when the lids are shut.
- **The bakery** is 윤포제과. **Beer** is not one of the words over the roofs in 10.
- **07c to 08.** He asks, with his palm up, and takes nothing. 싫어! is an answer.
- **The upright film** has its own places to look (`film/tall.ts`) and nothing else of its own: the same acting, the same cuts, the same sound.
- **Strips** (`rig/letters.ts`): `flap(t)` and `leave(t, 'flap')` turn a whole strip on its upper edge and show no letters until it is past 60 degrees.

## Story

A small child wakes in a house where everybody can talk. She wants the bread. She points, and nobody moves. She builds one word, 빵, and gets it. Later her mother puts a coin in her hand and sends her out alone to buy some more. All the way down the street people ask where she is going. The question and the bread stay the same. She grows up, and so does the answer. When she opens her fist at the bakery the coin is still in it. At home everybody has moved up one seat, and a smaller child points at the bun. The wheel of the first breakfast opens round her again, with sentences on it, and she answers with her mother's words.

A viewer with no Korean learns to read one word and is never told so. At 0:46 it hangs alone in the dusk and they can read it, and then they watch it turn into French. At 0:57 they find it by themselves, on one strip out of seven, before the wheel does.

## Rules

1. **A word is a thing in a place.** A sentence that is heard hangs in the room as solid strokes at different depths. One place exists from which they line up, and it is where somebody in the story would be. Strokes are never morphed, faded or typed on. (`Strokes` in the rig.)
2. **Hearing lines up, saying builds.** What she hears is complete and scattered, and she has to get to it. What she says is dropped, swung or rolled into place piece by piece.
3. **빵 is persimmon, `RED` 0xcf4a22, and always whole.** She always wears one thing of that colour. Nothing and nobody else in a frame may have it: move the thing, recolour it or turn the lens.
4. **Paper means understood.** The game's cream strip slaps in behind strokes that have just been read. On the street, speech is strips on a string, because by then it is hers.
5. **Few lines of English**, all in the game's own dark strip and, in the walk, always low in the picture under the two who are talking: *Where are you going?* · *I am NOT getting bread.* · *Walk with me.* · and the end card, *Grow up in another language.* / *A game in development*. The meanings that drop from the street signs are the game's own help. The mother's sentence is not translated: the bread translates it.
6. **The lens is somebody's height.** Until it leaves her at 0:29.8 it is never above a five-year-old's eyes unless the shot says why.
7. **Three silences**: 0:05.4 to 0:06.8 (the point), 0:24.1 to 0:24.7 (after 싫어!), 0:53.4 to 0:54.8 (the small child's point). Nothing sounds in them, no music, no room tone. Nobody may trim them.
8. **Feet are the only drum.** Bare feet start it at 0:03.0, her steps keep it through the walk, and it stops when she gets home.
9. Every cut lands on a beat and on a thing that carries over. Take the place from `marks.json` of the shot before and give it to the shot after.

## Tempo

100 to the minute. A beat is 0.6 s, 36 frames; a bar is 2.4 s, 144 frames. Eighths are 18 frames, triplets 12, sixteenths 9, so every step and every landing falls on a whole frame. Her running feet: 18 frames each. Walking: 24 at five, 27 at eight, 30 at eleven, 36 and dragging at fifteen, 36 at thirty-one, in step with her father. The rough shots do not keep to this yet; set it with the walking speed, from `stride()` in `src/people/bodies/pose.ts`. Lengths are in `film/edit.json`; a shot may be made longer than its cut, never shorter.

The key of the film is the note of the brass rice bowl that rings when 빵 lands (0:12.6). It rings again under the turn (0:45.9) and under the title. The mother's sentence, 빵 먹고 싶어? 자, 여기 빵, has a tune of its own as she says it; played on a zither it is the only theme, and it is heard whole twice, in shots 05 and 15.

## Shots

Times are places in the film. "Rough" says what the animatic has shown and what is wrong with it.

### 01-waking · 0:00.0 to 0:02.4, 4 beats

| | |
|---|---|
| Idea | I am small, I have just woken, and I understand nothing. |
| Stage | Her room, 07:20, March. Quilt, wardrobe, door ajar. Kong the dog behind the hill of her knees. |
| Beats | The film cuts in at 1.4 s of the shot, on the light: in its first picture the lids are already apart and somebody stands between them, waving, with letters round her. They sink once more and give up. Kong is there at 2.6; at 2.7 his head goes over to one side: he has understood what was said and we have not. At 3.3 he gathers himself, at 3.5 he drops off the bed. |
| Lens | On the pillow, tipped 24 degrees, 23 mm wide open. It rights itself as she lifts her head. Focus is late: hand's breadth, then the door, then the dog. It is dragged down after him. |
| Lettering | 하루야, 일어나! (Haru, get up!) comes out of the mother's mouth as strokes as long as an arm and hangs in the doorway in pieces. One goes past the lens as a dark blur. It never reads. |
| Light | Honey through curtains. Exposure starts too bright and settles like an eye. |
| Sound | Through a wall: a pan, her name as a tune without consonants (1.44). Kong's bell is the only clear thing. |
| Out | Kong drops out of the bottom of the frame. In 02 two feet land. |

### 02-feet · 0:02.4 to 0:03.6, 2 beats

| | |
|---|---|
| Idea | Hungry. |
| Stage | The hall, wooden boards, doors on both sides, a green cushion at the far end. |
| Beats | Two bare feet land on beat 1. The muffling is gone on that impact. Five steps after a dog's behind. At 1.0 her legs go from under her, at 1.13 she is down on the cushion, both soles to the lens, and slides. |
| Lens | 10 cm off the floor, half a metre behind her heels, 18 mm, chasing and a little too slow. It drops with her. |
| Light | Bars of sun from each open door. |
| Sound | Skin on wood, claws in between. The house comes into focus: water, a radio, spoons. |
| Out | Her red back in the middle of the picture. In 03 it is in the same place, at the table. |

### 03-point · 0:03.6 to 0:07.2, 6 beats

| | |
|---|---|
| Idea | Everybody can talk but me. |
| Stage | The round table: father opposite in his green jacket, grandmother right in a knit vest and flowered trousers, big brother left with a spoon in his mouth, mother's shoulder at the left edge. She is three (`TINY`) here and until the bread is in her hands (05). Breakfast for five (`_table.ts`). One bun on a pale plate of its own, and nothing but bare wood between it and her finger. |
| Beats | Four people talk over one another and their strokes fly out and mill about above the food. Her left arm goes out; it is half a table short. On beat 4 everything stops, and the strokes stop dead in the air with it. Four faces turn, one after another. She stretches until it shakes, gains a finger's breadth, and it sinks. |
| Lens | `POINT_LENS`: over her left shoulder, 22.5 mm. Dead still from beat 4 for a third of a second; then it goes towards the bun, so slowly that nobody sees it start. The first picture is the one that comes back in 14. |
| Light | When they stop the room is a third darker in one frame. Then, while nobody moves, it goes on sinking and the bun comes up out of it: it is the only thing that changes, so that is where one looks. |
| Sound | Spoons, four voices through water, a stomach. On beat 4 all of it is cut off. **Silence one**, 1.36 s. At the end, her breath in. |
| Out | Her arm. In 04 it is the same arm from the side. |

### 04-bread · 0:07.2 to 0:13.8, 11 beats

| | |
|---|---|
| Idea | Somebody chooses a word, and it does something. The first one does the wrong thing. |
| Stage | The same table from between the mother and the brother. She is on the right, the word stands over the wood, grandmother behind it. |
| The wrong word | The game's own wheel opens round her face. 엄마, 응, 우유, and the green button at 0.6. 우유 hops out of her mouth on to the table. Grandmother is delighted: a glass of milk is down beside the word at 1.2, and the paper slaps up behind it, which is how one learns what 우유 is. Everybody is pleased. She looks past it at the bread, and then at her mother. The card goes down on its face. |
| The right one | The wheel again, at 2.14, on 우유. The tooth goes the long way round, past 이거 and 국, to 빵. The button at 3.0. ㅂ, ㅂ, ㅏ, and an ㅇ the shape of her lips, which drops on the wood and runs off, turns by the brother's rice, nearly falls, comes back and rocks to rest. The others go up a third higher, hang for six frames and come down in four, on beat 9 (5.4). What lands lies on the ring; the ring gives by a third, bowls and glass leave the wood, the lens is knocked down and back. Then one after another, four or five frames apart: mother, grandmother, father, brother. She is the last to know what she has done. |
| Lens | 35 mm on her face; out to 33 mm for the milk, with the bun at the left of the picture; back to her face; with the first letter out over the table, 24 mm. |
| Lettering | 우유 in ink, 11 cm. **빵**, thick persimmon card, 42 cm. |
| Sound | Grandmother's 아이고, 내 새끼, not understood. A glass on wood. Two knuckles, a hinge, a coin rolling. Then the rice bowl: **the note**, and on the same frame her voice: 빵. The room comes back, and grandmother cries **아이고, 말문 트였네!**, which is what a family says when a child begins to speak, and the title of the film. |
| To record | `g-malmun` in `sound/lines.py`. Until then only 아이고 is heard. |
| Out | 05 begins with the word where it stood. |

The wheel is the game's: at the first breakfast it has these seven bare words, and A says them (`firstWords` in `src/ui/speak/ideas.ts`). 우유 gets milk there too, and 빵 gets 빵 먹고 싶어? 자, 여기 빵.

### 05-answer · 0:13.8 to 0:16.8, 5 beats

| | |
|---|---|
| Idea | You understand by getting to where somebody is. |
| Stage | Through her eyes. Mother at arm's length, brother beside her, kitchen behind. |
| Beats | Mother: 빵 먹고 싶어? She picks up the bun. The sentence hangs beside her in pieces, except for two persimmon words that are whole. 자, 여기 빵. She holds it out. From 0.7 to 1.8 the child leans for it, and we lean with her. Two small red sleeves come up from below. The last stroke arrives at 1.85, and at 1.95 the hands close on the bread and the paper slaps in behind it. Then nothing else but her mother's face. |
| Lens | From `T.at(0.62, 0.7, 1.06)` to `READ_LENS`, 22.7 mm, with one push. Wide open while she leans, stopped down when she is there. |
| Lettering | Five of the largest strokes hang an arm's length from her. They come through the picture out of focus, over her mother's head; the small ones hardly move. Nothing crosses her mother's face. No translation. |
| Sound | The same recording twice in one breath: melody only, then, as the strokes meet, every consonant. Paper slap on the crack of the crust. The theme, whole, very quiet, under her voice. |
| Out | The paper's snap. |

### 06a-sit, 06b-milk, 06d-rain · 0:16.8 to 0:20.1, 5.5 beats

One shot in three pictures: 2, 2 and 1.5 beats. Every word moves as the thing does that it names, and none of them falls from above: that is kept for 싫어.

| | |
|---|---|
| Idea | Words do things. |
| 06a | 앉아! (Sit!) gets up on its hind legs in front of the dog, taller than he is: the round heads go up, the long strokes are its legs. It sits, and so does he, on the same frame; its second half is five frames slower, and the stroke at the end wags. |
| 06b | A milk carton goes over. From straight above: a stream leaves its mouth and runs along grooves nobody saw, stroke by stroke, and they are 우유 (milk), which one has met before. |
| 06d | The end of a wet afternoon, a lit window in the puddles. 비 (rain) runs down out of the rain stroke by stroke, as a drop does on a window, hangs, pulls back a little and drips. A drop bursts in her palm, she laughs. |
| Sound | Each word is one hit: the dog's behind, the splash, a drop. Three notes of the bowl's chord. |
| Out | Her open palm held up to the rain is the open hand of 07. |

### 07a-give, 07b-please, 07c-pretty · 0:20.1 to 0:22.5, 4 beats

One shot in three pictures: 1, 1.5 and 1.5 beats.

| | |
|---|---|
| Idea | Who you ask decides how you ask. And then you are the one who is asked. |
| 07a | Living room, mother on her haunches. One hand: 줘 (gimme), and it is in the hand. |
| 07b | Kindergarten, the teacher has the yellow car. The second hand arrives under the first and she bows: 주세요 (please may I have it). On the last syllable it is put into both her hands. |
| 07c | She has eyes for nothing else. Doyun's palm comes into the same place in the picture, and it is he who says 줘. She knows that word. She takes the car home to her chest. |
| Lens | Her height, side on, 36 mm, still. |
| Lettering | Over the hand. 줘 is tossed, the second time from the other side. 주세요 bows, each syllable lower than the last. |
| Sound | Three notes, flat; the same, polite; the first ones again, two octaves lower. |
| Out | Her brows, the car in both her hands, his palm still out: 08 begins there, and 싫어! answers him. |

좀 주라 is out: it is how a teenager begs, and nobody took the difference from 주세요.

### 08-no · 0:22.5 to 0:25.5, 5 beats

| | |
|---|---|
| Idea | A word can stop a room. |
| Stage | The kindergarten, a pale rug, every child in it. She has the car against her jumper. Doyun stands at arm's length with his palm out: he has said 줘. |
| Beats | The game's cross stands beside them with the four words she always has: 응!, 엄마!, 이거 뭐야?, 싫어. Press at 0.45; 싫어 goes dark and flies into her mouth, and as she breathes in the rest is blown off the side of the picture. At 0.85 the word comes out of her mouth, grows as it goes, is a metre tall and on the ground at 1.05, and slides on with its heels in. It shoves Doyun the length of the rug, with a fold of the rug in front of it. The exclamation mark lands last. Then nothing. A block falls over. At 2.17 he looks at the hand that is still out, puts the other under it, and bows, as she did at 주세요. |
| Lens | Child's eye height, square on, 26 mm. |
| Out | His two open palms; in 09 a coin falls into an open palm. |
| Why no snatching | 싫어! answers a request. A Korean child whose toy is taken shouts something else. |

### 09-coin · 0:25.5 to 0:28.2, 4.5 beats

| | |
|---|---|
| Idea | Go and get it yourself. |
| Stage | The hall by the front door, the mother on her haunches, the father by the wall behind a newspaper. |
| Beats | The coin lands at 0.2 and the fist is shut from 0.7. At 1.2 she turns and the lens is left behind. At 1.92 she stands on the sill, a small figure in a square of light, looks back at her mother and nods. At 2.24 she runs. She is whole all the way: the plinth of the house, which runs across its own doorway, is cut open here. The white takes everything at once, and her red jumper is the last thing to be seen. The newspaper goes out after her. |
| Lens | 48 to 24 mm, back down the hall. |
| Out | White. |
| Still to record | 빵, 알지? is clipped for an only instruction. 빵 하나만 사 와. 알았지? is better, and her nod answers it. |

### 10-town · 0:28.2 to 0:32.7, 7.5 beats

| | |
|---|---|
| Idea | A whole city, and it can be read. |
| Stage | The last sixty metres of Harbour Road before the bakery, a low sun, people walking in the road. Kong is on a lead round her waist. On her right somebody is running with an open newspaper. |
| Beats | She points and signs answer: 나루의원 at 1.2, 백반 at 1.5, 옷 at 1.8. At 2.1 she points at 빵, and nothing comes down, because nothing has to. Both arms go up. That sets the street off: a front of blossom and strips leaves her at 2.14, the lens sinks by a hand's breadth and is dragged after it, past the word and up over the roofs, 1.2 s from the ground to the last chimney. Names shoot up their poles from near to far, go past, and settle. The sun goes down while we climb. 빵 comes last, over the bakery at 4.57 and once more further off at 4.8, on the note of the bowl. |
| Lens | Behind her at 92 cm, 20 mm, then one rising curve to 58 m. |
| Lettering | Over the roofs are the words a child of five has: 집, 바다, 산, 나무, 시장, and one word from a shop's pole. Half as many as before and half as large again. |
| What the game has | Looking at a sign lets its meaning down, and since today a sign that has been read keeps its strip (own commit). Pointing at one, and names over the roofs, are the film's own lettering. |
| Out | The persimmon card in the middle of the picture. |

### 11-walk · 0:32.7 to 0:45.9, 22 beats

| | |
|---|---|
| Idea | Your age is your level. |
| Stage | The same road, 항구로, from the housing agency to 윤포제과, the town's bakery. One take. |
| Beats | See the table below. Walking is walking; between two people the years run: about a second in which she breaks into a run, her clothes are drawn up over her from the shoes like a sheet of paper, the trees turn and the shadows swing. |
| Lens | At her eyes, square to the shops, `wide` times her own height away. She stays the same size from five to thirty-one and the world comes down round her: at five grown-ups are cut off at the chin, at fifteen they fit. The last sentence does not fit, and the lens has to back away to get it in. |
| Lettering | `line`: strips on a string tied to her. The verb is over her head and the rest trails behind; 빵 never leaves the string but slides to its place in each new sentence. The meanings that hang on the signs let go and drop behind her as she gets too old for them. By fifteen there are none. |
| Light | One day and one year at once: morning in spring, noon in summer, low sun in autumn, snow at dusk, spring again with the lamps lit. |
| Sound | Her steps, longer and lower with age. One phrase of the theme is added at each age, zither, then a second instrument. The askers' three rising notes are the same every time. She kicks a stone at fifteen. |
| Out | Her head and the persimmon card over it, in the same place as in 12a. |
| To make it extraordinary | The father. He follows her from the first frame behind a newspaper with two eyes over the top of it, a giant at five, and gets smaller and greyer. When she is thirty-one he folds it and catches up. It is the love story of the film and nobody points at it. |
| Rough | It works in one take. Her last sentence is complete for a bar and a half: keep that. *Where are you going?* sits close to the right edge and has to be readable for a second and a half. The askers' strips touch hers as she passes. The scarf and her satchel are the persimmon at fifteen and must be seen. The father's walk skates where the years run. |
| Fourth cut | Same length. *Where are you going?* stands under the first question. At 9.0 she runs out of the picture, and for one second the lens is her father's: he stops, the paper sinks, he sees her go and says 어디 가? (9.5) to an empty street, and his hair turns white while the snow goes. He lets go of the paper; it fills the frame (10.1 to 10.3), and when it is gone she is grown, ahead of him, with her back to him and an elbow out. 아빠, 몰래 따라오지 말고 (10.41): he runs up, is found out, rubs the back of his head. Arm in arm (11.3), 오늘은 같이 가 (11.72), her head on his shoulder (11.95). At 12.3 she turns to the door, and he is a step behind her, where he has always been. Nobody passes through or behind anybody. Her fist stays shut: the coin is in it. 빵 waits outside the picture while the first half of the sentence is up. Strips turn on one hinge and never show half a word. **The line still has to be recorded** (`h-dad` in `sound/lines.py`); what is heard is a stand-in cut from takes of her own voice. |

| Beat | Age | Asked by | Answer | Season, hour, clothes |
|---|---|---|---|---|
| 1 to 2.5 | 5 | the grandfather next door: 어디 가? *Where are you going?* | 빵! (bread!) | Cherry, 09:30. Red jumper, yellow shoes. |
| 4 to 6.5 | 8 | the lady from the shop: 어디 가? | 빵 사러 가요! (I'm going to buy bread!) | August, noon. Red T-shirt, satchel. |
| 8 to 10.5 | 11 | her grandmother: 어디 가? | 엄마가 빵 사 오래요 (Mum says to bring bread) | Ginkgo yellow, 15:30. Red satchel. |
| 12 to 16 | 15 | Jiho, already laughing: 어디 가? | 빵 사러 가는 거 아니거든? *I am NOT getting bread.* | Snow, 16:45. Uniform, padded coat, red scarf. |
| 17 to 22 | 31 | her father, who has let go of the newspaper: 어디 가? | 아빠, 몰래 따라오지 말고, 오늘은 같이 가. 빵 사러. *Walk with me.* | Spring, 18:45. Camel coat, red jumper. |

The register is right for each: 반말 to a neighbour at five is a small child's, -요 arrives at eight, 사 오래요 reports what somebody else said, -거든? is how a fifteen-year-old shuts a friend up, and a grown daughter is back to 반말 with her father. Only its second half is translated.

### 12a-turn to 12g-bakery · 0:45.9 to 0:50.7, 8 beats

One word in five places, in this order: 12a, 12f, 12d, 12e, 12g. (Fourth cut. `_turn.ts` holds the word and the lens, each file its place.)

| | |
|---|---|
| Idea | One word, a whole life behind it, and another language. |
| Beats | **12a** (1.5): the crossing at sunset. She waits on the island in the middle of the road with her back to us, and the sun is in the ㅇ. **12f** (1.5): supper in the neighbours' yard; three glasses meet at 0.3, at the height of a chin, with bent arms. **12d** (2): a hospital before dawn. She has brought her grandmother bread; two old hands come round it and round hers. **12e** (1.5): the sea, her father, a boat. Nothing is behind the word but sky, and at 0.2 a gust turns it over: 빵, a red bar, *du pain*. **12g** (1.5): Clervanne, *Bonjour !*, a baguette goes by. |
| Lettering | A sign with two sides (`sign` in `rig/solid.ts`): 빵 on the front, *du pain* on the back. Edge on it is a bar, and one word is gone before the other is there, so nothing is ever read through anything. It swings back 11 degrees, goes over in 0.37 s, too far, and is still coming to rest after the cut. It hangs in the picture and not in the place: y 0.5, letters 0.45 of half the picture (`WORD`), the same in all five. In the hospital it is 9 m off, soft and darker: there one looks at the hands. |
| Lens | A place has a lens of its own (`look`). It always moves a little, 5 to 9 degrees round her and closer. |
| Cuts | No posts. The word, her red and the hands carry over: glasses together, then bread in hands. |
| Sound | The bowl's note never stops; the town under it changes key with every place. A shop bell at the end. |
| Gone | The station in the rain and the noodle shop: five places in 0.6 s each were none. |

### 13-counter · 0:50.7 to 0:52.8, 3.5 beats

| | |
|---|---|
| Idea | The errand is over. |
| Beats | A fist, and the coin is not to be seen. It opens finger by finger, the other hand under the wrist as at 주세요. 0.56 to 0.94: an open palm, nothing moves but a stripe of light on the coin. The hand goes down to the wood and the coin slides off the fingers, rocks once each way and lies still at 1.56, sun up. An old hand comes from the other side and pushes the bun on its paper into the middle (1.2 to 1.78). |
| Lens | 56 cm above, 42 mm, still. |
| Coin | A sun over three waves; the size of a five hundred, a little bigger than life. The same in 09. |
| Out | The bun lies where the bun of 14 lies in the picture. |

### 14-seat · 0:52.8 to 0:56.4, 6 beats

| | |
|---|---|
| Idea | Now it is somebody else who cannot say it. |
| Stage | Shot 03 again, twenty-six years on. Everybody has moved up one seat. Her mother has the grandmother's place, a grey perm, and still wears the blouse with the blue dots. The grandmother is a photograph on the cabinet behind her, in the lilac vest. |
| Beats | A small finger, a hand's breadth of bare wood, the bun. Stop at 0.6 s. The strokes sink like leaves. **Silence three**, to the breath at 1.98 and not longer: on "…빵" at 2.4 the room comes back. Then 1.2 seconds for the faces, one after another: hers, her mother's, her father's, her brother's. |
| Lens | `POINT_LENS`, to the millimetre. |
| Out | The small arm is still out. |

### 14b-hers · 0:56.4 to 0:58.8, 4 beats

| | |
|---|---|
| Idea | Now it is her turn to choose, and I know which one it is. |
| Stage | Across the table from her, as 04 was across from the child. The small finger is still out, at the left of the picture. |
| Beats | The wheel of 04, open at 0.02. It had seven words; now it has seven sentences: 밥부터 먹자, 뭐라고?, 우유 줄까?, 이리 와, 조금만 기다려, 빵 먹고 싶어?, 잘했어!. The tooth stops at 우유 줄까?, where 우유 was, and that is wrong again. She looks down at the bread (0.86) and at the child. The tooth goes the long way round to 빵 먹고 싶어? (1.28), and the button goes down at 1.8. Her breath, and her hand is on its way to the bun. |
| Why | From 0:23 on nobody had pressed a button. This is the wheel a second time, a level up, and the first time the viewer can play it: 빵 is on one strip only. |
| Sound | Two chords that want to go home, a plucked note for each step of the tooth, and nothing after the button but her breath. |
| Out | Her hand; in 15 it is on the bread. |
| To be checked | The seven sentences, by a native speaker. |

### 15-words · 0:58.8 to 1:01.8, 5 beats

| | |
|---|---|
| Idea | You are standing where she stood. |
| Beats | Shot 05 once more, from the same cushion, over the shoulder of somebody who was not born then. Haru is where her mother was, with the bun in the same hand. The strokes hang in pieces. From 1.05 the small head goes to the bread and the lens goes with it (`go` in the shot moves both), and at 2.2, on Haru's last word, they are the same two lines in the same place of the picture as at 0:15.6. The game's paper slaps in behind them. |
| Lens | `READ_LENS`, 50 cm further back, 35 mm. If 05 is moved, this has to move with it. |
| Sound | She is heard whole, every consonant, from the first word. |
| Out | The last 빵, on the paper; in 15b somebody's lips say it. |

### 15b-mother · 1:01.8 to 1:03.6, 3 beats

| | |
|---|---|
| Idea | She hears herself. |
| Beats | The old mother, and beside her on the dresser the photograph of hers. She listens. At 0.32 she knows the words. From 0.74 to 1.06 her lips go through the last one, 빵, and nobody hears it. She smiles and looks down at the small one. |
| Lens | 55 mm, coming closer by a hand. |

### 16-title · 1:03.6 to 1:09.6, 10 beats

| | |
|---|---|
| Idea | 말문, the gate of words. |
| Stage | Two people cross-legged on two cushions, table and family behind them, breakfast in the sun. |
| Beats | Haru's arm is on its way home. The small one lifts the bun in two hands and bites at 0.62; a tug, crumbs, a bite is missing, she chews and looks up. The lids sink from 1.48, win a little back, and shut over everything at 2.4. In their red the word stands black for a quarter of a second. Dark. At 2.7 and 3.0 its two ㅁ open like eyes: a little, half shut again, open. The room behind them is still in the sun, and what falls out of them shows the letters. *Malmun, the gate of words* at 3.45, *Grow up in another language.* at 3.6, *A game in development* at 4.2. The small one looks up at 4.1, takes a breath at 4.72 and opens her mouth. Black at 5.7. |
| Lens | 35.5 mm, drifting to the last frame. While the lids are shut both of them are moved to where the windows are (`moved`). |
| Lettering | Drawn, each letter one piece of card with its corners cut off. Nothing flies. It has no light but that of the two windows, which changes when somebody in them moves. Two sizes of type under it. |

## What makes it a game and not a story about one

Everything up to 0:32 can be played: waking, asking for bread, the spill, the dog, the kindergarten, the street and its signs, and an errand with a father behind a newspaper. (In the game that errand is for bean sprouts, with two thousand won, at the shop; one coin for bread is the film's.) So can the places of the turn and the French town. Ages eight to twenty in the walk are the promise, and the last card says *A game in development*. Nobody explains it on screen. The mother who chooses her sentence in 14b is promise too: the game has that wheel, with sentences on it, for a child of five.

## For whoever makes a shot

- Your file is in `film/shots/`. It already runs. Keep its id, its length in `edit.json` and what the row "Out" says. Everything else in it may be thrown away for something better.
- Shared: `_film.ts` (beat, colours, her clothes, the table, the two lenses that return), `_ask.ts` (07), `_turn.ts` (12), `_later.ts` (14 to 16). New in the rig: `Strokes`, `carve`, `line`, `bun`, `coin`, `newspaper`, `blot`. If you change a shared file, run the other shots that use it.
- Work at `--sheet 12` and `--draft`. Look at the two frames of every cut in `out/cut/animatic-cuts.jpg` after `film/cut --name animatic`. One heavy render at a time.
- New Korean for `Strokes`: add it to `film/data/strokes.txt`, then `python3 film/type/strokes.py film/data/strokes.json "$(cat film/data/strokes.txt)"`. It needs fonttools and shapely. `line` and labels need nothing.
- `Strokes` that are to be read want `hand` at 0.12 or less, and at least a beat of stillness.
- Faces are drawn, hands are mittens. Act with eyes, brows, the timing of a blink and the tilt of a head. Nobody stares: give everybody something to look at before they look at her.
- Before you hand in: put five frames of your shot next to the best trailer you know, name the three weakest things and mend them.

## Who makes what

| | Shots | Owns |
|---|---|---|
| A | 01-waking, 02-feet, 09-coin, 10-town | the way from the pillow to the street |
| B | 03-point, 04-bread, 05-answer | `_film.ts`: the table, `POINT_LENS`, `READ_LENS`; `rig/strokes.ts` |
| C | 06a-sit, 06b-milk, 06d-rain, 07a-give, 07b-please, 07c-pretty, 08-no | `_ask.ts` |
| D | 11-walk | `rig/line.ts`, her body and clothes at every age, her father |
| E | 12a-turn, 12f-yard, 12d-ward, 12e-sea, 12g-bakery, 13-counter | `_turn.ts`, `rig/solid.ts` |
| F | 14-seat, 15-words, 15b-mother, 16-title | `_later.ts` |

Three things pass between groups. B settles the table and its two lenses first; F takes them as they are. A and E agree on one hand and one coin (09 and 13). D's last frame gives E the place of the persimmon card.

## To be checked by a native speaker before recording

The five answers of the walk, above all 아빠, 몰래 따라오지 말고, 오늘은 같이 가. 빵 사러; also 아이고, 말문 트였네!, 빵, 알지? and the seven sentences on the wheel of 14b.
