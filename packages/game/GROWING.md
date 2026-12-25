# Growing up in Yunpo

You are five. You wake in your own room in a low house in the old quarter, 300 metres on foot from the kindergarten. The [README](../../README.md#vision) says what the game is for and wins over this file. `src/kid/contract.ts` is the exact version of everything below.

## An ordinary Tuesday

The clock runs ten city seconds to one real second. `days.pass()` skips naps and nights. A day is about 45 minutes; `play` and `free` can be left early.

| Clock | Scene | What there is |
|---|---|---|
| 07:20 | `wake` | Kong the dog sits by the bed. Mum shouts your name from the kitchen, up to four times. Dad is at the basin, Gran on the sofa, Gaon asleep. |
| 07:36 | `breakfast` | Low table. Rice, soup, egg, bread, milk. You say what you want; pouring can spill. |
| 08:06 | `dress` | Pyjamas off, which jumper, shoes on the right feet, bag. |
| 08:24 | `walk_there` | With Mum's hand or ahead of it. The grandfather next door sweeps. The shop, cats, a crossing. |
| 09:00 | `gate` | Goodbye to Mum. You can go in, cling, or slip away. |
| 09:12 | `circle` | The teacher asks each child something. Song, weather, today's helper. |
| 10:00 | `play` | Blocks, drawing, the toy kitchen. Jiho shares, Seoa makes rules, Yuna is shy, Doyun takes the car. |
| 12:00 | `lunch` | Trays, kimchi you may not want, seconds, washing hands. |
| 12:48 | `nap` | Whispering, or sleep, which skips to 14:00. |
| 14:00 | `outside` | Swing, slide, hide and seek. What happened with Doyun comes back here. |
| 15:00 | `walk_home` | Gran or Mum at the gate. The shop, if you ask. |
| 15:36 | `free` | Anywhere in town. After a while people look for you, kindly. |
| 18:30 | `dinner` | Dad is home. "오늘 뭐 했어?" They already know some of it. |
| 19:24 | `bath` | Warm water, toys, hair washed under protest. |
| 20:00 | `bed` | A story, one question, lights out. The night skips to 07:20. |

Nothing waits for you and nothing is failed. Skip any scene and the people in it react: they call, come, ask others, and tell it at dinner.

## Contracts

Every module is `kidModule({ id, setup(reg) })`, every view `kidView(...)`; both do nothing in an Arrive life. Services exist after `setup`; use them from `init` on. Types: `src/kid/contract.ts`. People: `ID.mother` and ten more, `src/kid/cast.ts`.

**Hearing** `sim.service('hearing')`
- `say(by, { text, en, loud?, to?, wait?, gesture? })` is the only way anybody speaks. English is required for every written line.
- Clear and faint range in metres: whisper 1.6 / 3, talk 7 / 12, shout 24 / 50. A wall halves both. `Heard.clear` is 1 when every word arrived; answer a faint line with "뭐라고? 이리 와서 말해 줘."
- `listen({ id, ears, rank, hear })` returns an `Answer { say, then, more }` or null. Rank 90 danger, 70 a scene waiting for this, 50 a person's own way, 20 general, 0 last resort. Being named adds 60, being faced or alone nearby 25. One answers, unless `more`. `then` runs after the last line, or at once if the child interrupts; it must be safe to lose on save.
- Answer `said.gist` (kind, thing, word), never grammar. If `said.right` is set, say it back inside your reply: "빵 먹고 싶어? 자, 여기 빵." Never correct, repeat a question for form, or grade.
- A line between two others needs `to`. People who talk among themselves use `say` with `to`, and the player overhears.

**Speaking** `suggest(id, () => Idea[])` offers sentences with a weight 0..1; the ring shows the best eight. Typed Korean and English go through the same `say`. Yes, no, "이거 뭐야?" and "엄마!" are always on the cross.

**Touching** `sim.service('hands')`: `provide(id, child => Thing[])` puts things within reach, `handle(verb, rank, (thing, to) => boolean)` does it. A shows the likeliest, X the next, B puts down. Every success emits `kid.did`.

**Needs** `sim.service('needs')`: level 0..1. At 0.5 it is felt and offered as a sentence, at 0.8 others see it, at 1 somebody comes. `add`, `ease`, event `kid.need`. No need can kill, faint or punish.

**Days** `sim.service('days')`: `plan(role, (hour, weekday) => Post | null)` is a person's timetable; `hold(role, id, post, rank)` overrides it, `hold(role, id, null)` lets go. Do not call `move.go` for the cast. `note('doyun.took_car')` today, `known('doyun.took_car')` tomorrow. Event `kid.scene`.

**The walk** `src/kid/town/walks.ts`: mother or grandmother beside the child to the kindergarten and home. "응, 손!" walks by itself, hand in hand, until the stick is pushed. They wait, race, stop at the shop with a coin, take another way, or are sent off with "나 혼자 갈래". `st.walk` in the town's save.

**Who hears** News, needs and questions are never answered by a baby while anybody older is within 4.5 m, unless it is called by name (`offer` in `src/kid/hearing`). At table `class.more()` brings water or another spoonful before any open question.

**Arriving** `town.take(who, to, id)` leads the child by the hand, `town.letGo()` ends it, and `town.brought.set(id, fn)` runs on arrival, also when somebody stands in the last metres. Whoever moves the child without the stick must leave `doing.act` at `walk`, or the lens stays behind.

**Care** `src/kid/needs/care.ts`: at 0.8 a grown-up near by asks, at 1 they see to it. Nothing is said in answer to it that a need does not mean.

**The view** `src/kid/look/view.ts`: behind the child while it walks. When it sits, is in the bath or is spoken to, `shot.ts` looks for the place from which the faces can be seen, the child's own first; hand in hand in the street the lens goes ahead of the two whenever one of them says something; in the bus (`bus.ts`) it sits across the aisle. `solid.ts` asks what is really drawn, so that no door or sofa fills the picture. The stick takes the view back. In the evening `print.pool` is the one lamp of the house: over the table, by the bed. `sharp.ts` draws fewer dots on a slow machine.

**The screen** `src/ui/child/layout.ts`: strips of speech never cover one another, the clock, the needs or the buttons; what is said to the child is laid first, what is only overheard may wait. A thing's own words for a verb (`as`) win; whatever is only in the pocket or could be thrown comes last.

**The class** `acorns.class`: `mine()` is where the child belongs at this hour, offered on A from anywhere in the rooms; `walkTo(point, then)` leads them there; `dishes()` and `bite()` are the tray.

**Ageing** `grow(why, by)`: for asking, sharing, refusing, comforting, finding the way. A full day well lived gives about 0.35, so six comes on the fourth morning or so (`kid.birthday`). Ages 5, 6, 8, 11, 15, 20. After six the house says plainly that the next years are not made yet and life at six goes on.

**Pets** `sim.service('pets')`: `go`, `does`; a pet has ears like anyone (`pet:kong`).

**House** `sim.service('house')`: `home`, `kindergarten`, `playground`, `shop`, `next`; `room('mine' | 'kitchen' | 'living' | 'bathroom' | 'bedroom:0')`; `spot(use, room)`.

**Controls** `import { controls } from 'src/input'`: `on(command, fn, layer?)`, `glyph(command)`, `pull('shout')`, `rumble`, `hold(layer)`. Never read a key or a pad yourself. `walkButtons(root, leave, layer)` makes any panel work with the pad.

| Pad | Keys | |
|---|---|---|
| sticks | WASD, drag | walk, look |
| A, X, B | E, F, Esc | do; do it with the next thing; put down, sit or go back |
| Y | T or Enter | say something |
| LT, RT | Ctrl, Shift | tiptoe and whisper; run and shout |
| cross ▲ ▼ ◀ ▶ | Z X C V | 응! / 싫어 / 이거 뭐야? / 엄마! |
| LB | G | names over everything near; choose one |
| L3, R3 | B, R | gestures; look ahead |
| RB | H | English on or off |
| View, Menu | Tab, P | the picture diary; controls, settings, save and leave |

On glass: the left thumb walks, buttons stand by the right one.

## Who owns what

| | Folder | Makes |
|---|---|---|
| 1 | `src/input`, `src/engine` | Pad, keys, touch sticks, rumble, menu; how the child moves; the camera indoors and out |
| 2 | `src/ui/speak` | Building any sentence with a pad: ideas, words, syllables, loudness |
| 3 | `src/ui/child`, `src/ui/paper.css` | Words over heads, prompts, needs, touch buttons, the day |
| 4 | `src/ui/start` | First screen, name, birthdays, the promise of later years, saves |
| 5 | `src/brain` | A local model as `hearing.thinker`, checked by `Fits`; the game is whole without it |
| 6 | `src/kid/hearing` | Reading a child's Korean; loudness, walls, overhearing, several voices |
| 7 | `src/kid/family` | Mum, Dad, Gran, Gaon; meals, dressing, bath, bed; the look of the house |
| 8 | `src/kid/school` | Teacher, Jiho, Seoa, Yuna, Doyun; the kindergarten's day and rooms |
| 9 | `src/kid/town` | The walk, the grandfather, the shop, strangers, being looked for |
| 10 | `src/kid/touch` | Carrying, pouring, drawing, throwing, hiding, climbing, and how it looks |
| 11 | `src/kid/needs`, `src/kid/pets` | The body and those who notice; Kong and the cats |
| 12 | `src/kid/days` | Timetable, memory, consequences on the next day, ageing five to six |

The lead owns `contract.ts`, `cast.ts`, `home.ts`, `kid/index.ts`, `src/core`, `modules.ts`, `views.ts`, `app/`. Ask before changing them; add types by declaration merging in your own folder. Every module and view is already registered. `index.ts` stays free of three.js, the DOM, `Date` and `Math.random`. State goes through `save` and `load`.

## Voices

Home 반말, short, warm, repeating: "우리 강아지, 잘 잤어?" Teacher 해요체: "그랬어요?" Friends 반말 with children's words: "내가 술래 할게!" Gran: "아이고, 내 새끼." Doyun excludes, teases, takes; no slurs, and there is always a way through (say stop, ask a friend, tell the teacher, walk off, offer a turn). No romance, no injury for fun, no brands.

## Working

Tests start from `tests/kid/life.ts`: `const l = new Life(); l.beside(ID.mother); l.say('빵 줘')`. Put yours in `tests/kid/<folder>.test.ts`.

`node scripts/live.ts` keeps a browser with a pretend Xbox pad open and plays the JavaScript it is sent, so that whole days can be lived and looked at; `node scripts/pad.ts shots` plays the first minutes. `?child` starts at once, with `&at=12`, `&name=`, `&sex=f`, `&webgl`.
