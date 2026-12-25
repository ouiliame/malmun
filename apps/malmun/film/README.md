# The film rig

The real game, played one frame at a time under the film's own clock and photographed through a lens. A shot is one file in `film/shots/`; nothing in `src/` knows about it.

```
film/shoot SHOT --still 1.2,3.4      PNGs of these moments, 960x540
film/shoot SHOT --sheet 12           contact sheet of twelve moments
film/shoot SHOT --draft              960x540 at 60, 4 pictures to a frame, draft.mp4
film/shoot SHOT --look               1920x1080, 16 to a frame, look.mp4
film/shoot SHOT                      master: 1920x1080, 64 to a frame, ProRes 4444 (--uhd for 3840x2160)
film/shoot SHOT --tall               the upright film, 1080x1920; add --draft, --sheet or --still as above
film/shoot SHOT --jumps              hands, feet and things that jump from one step of the game to the next
film/shoot SHOT --ask 'JS'           opens the shot and prints an expression; `stage` is there
film/cut LIST.json [--master|--full] cuts shots together (--full: 1920x1080 from whatever there is), with a sheet of every cut and one list of all sounds
```

Everything lands in `film/production/out/` (`FILM_OUT` changes it): `shots/SHOT/` and `cut/`. `--samples n`, `--size WxH`, `--from s`, `--to s` work with all of them. Files in `shots/` that begin with `_` are shared code. A mistake in one shot does not stop another. Renders of 12 samples and more wait for each other.

A shot always plays from its beginning, sixteen ticks to a frame. The same command gives the same picture bit for bit, and a still agrees with the frame of a sheet or a master at the same size and samples (in the shot with the most letters about ten single pixels on their edges did not). Quiet shots can set `ticks: 8` and are made faster; settle it before cutting, because it changes the frames.

The graphics card is shared. A shot waits until there is room for it, about 1 GB at 1920x1080 and 2 GB at 3840x2160.

## A shot

```ts
import { curve, lerp, shot, smooth } from '../rig';
export default shot({ id: 'my-shot', idea: 'one sentence: what the viewer gets', seconds: 5,
  setting: { month: 5, weekday: 2, hour: 17.9, sky: 'clear', settle: 20, before: 1.5 },
  play(s) { /* say who does what when, then the camera; every time is a second of the shot */ } });
```

`setting`: `life` child (the family's house in Yunpo) or grown (the town game), `town` yunpo, clervanne, salvane, `age`, `sex`, `name`, `month` 1..12, `weekday`, `hour`, `sky` clear fair overcast rain after storm snow fog dust or numbers, `before` seconds lived before the first frame, `settle` city minutes the town lives before that, `alone` nobody but your cast, `ticks` steps of the game to a frame (16; 48 where things are fast).

**Who.** `s.me`, `s.who('mother')` (or any role in `src/kid/contract.ts`), `s.extra(look, 'f', 34, 'name')`. A family member the shot does not name is not there. Each has:
`put({x, z, yaw, y, place})` · `walk(points, t => metres, run)` · `along(t, ahead)` where they are at any time, for cameras · `does('sit', t, furniture)` any act of `pose.ts` · `look(who | point | null, t)` · `feel({smile, joy, worry, lift, eyes, open, blush}, t, seconds)` · `reach('R', point, t, seconds, until, grip)`, the back follows what the arm cannot reach · `hand('R')` · `say(text, en, t, {to, loud, label, gesture})` · `wears({pieces, top, bottom, ...}, t, seconds)` changes from the shoes up · `hair('side', t, seconds)` · `ages(t => years)` · `bend((pose, t) => ...)` last word on the skeleton · `hide()`, `pov()`.
`s.dog.put / run / does / gaze`.

**Where.** `s.within(place)` gives furniture and points in a building's own metres; `s.door(place).out(3, 1)`; `s.street(id)`; `s.place('cafe')`; `s.ground(x, z, y)`; `s.free(eye, aim)` metres until a wall or furniture is in the way; `s.tow(point, 8)` no cars or vans there.

**Things.** `s.thing('bread_ko').at(p)`, `.hand(who, 'R')`, `.from(t, seconds, t => ({p, yaw}))`, `.move(t => ({p, yaw}))`. Any item type of the game.

**Lens.** `s.camera(t => ({ eye, aim, mm, f, focus, roll, hand }))`, exact at every instant of the open shutter. `mm` on a 36 mm frame, `f` 1.4 is shallow, left out is sharp everywhere, `focus` metres or a point, `hand` 0.2 to 1. Build paths with `curve([[t, v], ...])`, `path([[t, [x, y, z]], ...])`, `spring`, `wind`, `drop`, `smooth`.

**Light.** `s.sunAt(t => hour)` and `s.season(t => month)` move only the light, trees and snow. `s.weather(t => ({...}))`, `s.gain = t => 1.1` exposure, `s.softness` of the sun, `s.shade = { still, live }` half the metres that get fine shadows, `s.lamp(point, colour, power, reach)`, `s.lids(t => open)` eyelids.

**Words.** `s.label({ text, style, size, pages })` is a strip of paper. It comes with `unfold(t)`, `page([t, ...])` word by word, `hang(t)`, `show()`; goes with `leave(t, 'fold' | 'fall' | 'drop' | 'blow')`; is a scrawl until `scribble(t, seconds)`; its jamo arrive with `build(slide | fall | blowIn, lands)` and drop off with `build(shed(...))`; it takes `wind(k)`, `nudge(t, way)`, `rain(from, to)`. Hold it with `s.over(label, who)`, `s.stick(label, point, yaw)` or `s.pin(label, t => ({x, y, far, h}))` on the picture. `s.signs.near(p, r)` finds signs, `s.signs.read(sign, t, { text })` lets their meaning down.

**Morning in a room.** `daylight(s, place, { aside, up, at, panes })` in `rig/window.ts` sends one sun through a room's windows on to floor, walls, furniture, bowls, faces and letters alike, with true shadows and contact shade. It gives `sun`, `shade`, `deep`, `dim` (each `.value`, at any time), `motes()` and `steam()`. `table(s)` in `shots/_film.ts` has it already as `T.day`, and `T.jolt(t, from)` makes everything on the table hop.

**Words that depend on where you stand.** `new Strokes(s, text, { size, mark: '빵' }).readFrom(lens, { x, y, far }).scatter(near, far, seed).spoken(who, t).paper(t)`: thick strokes at different depths that are a line of type from one lens only. `.move((stroke, t) => ({ x, y, z, turn, tip, roll, size, hide }))` for anything a stroke does by itself. `.fly((stroke, t) => ({ p, roll, ... }))` sends every stroke its own way through the world, `perches(lens, n, { clear, ... })` finds them places in a picture that cover no face, `.carried(0, from, k)` brings one character in whole. New syllables have to be cut first, see `rig/strokes.ts`. `carve(s, '빵', 'du pain', H, R)` is one solid that is two words, a quarter turn apart. `sign(s, '빵', 'du pain', H)` has a word on each side, like the sign over a shop: `.turn(angle)`. `line(s, who, [{ t, words }], ...)` is a sentence pegged on a string behind somebody who walks.

**The wheel.** `wheel(s, { words, at, open, points, say, ... })` in `rig/wheel.ts` is the game's own ring of things to say, hung in front of the lens: ink outside the hole, strips, a tooth that hunts round the rim, the green button. `utensil(s, 'spoon')` and the breakfast for five are in `shots/_table.ts`; `table(s, { aside })` puts dishes out of the way for one shot.

**Props.** `bun(s)`, `coin(s)`, `newspaper(s)`, `blot(s, w, d)` in `rig/props.ts`; `s.prop(group)` makes a thing of any group of your own. `s.door(place).open()` at a moment turns the door. `s.press.U.lift.value = 0` prints black as black.

**Skin.** `hands(s, who)` gives somebody fingers for a close picture: `.R.curl = (finger, t) => 0..1`, `.R.face = t => ({ fingers, palm })` in world directions, `.R.wrist(palm, fingers)` for `reach`, `.R.palm()` where a thing lies. `feet(s, who)` gives toes. They are meshed for every picture; one hand costs little, four near the lens are felt.

**A beam.** `beam(s, { from, to, wide, power })` is a lamp with a shadow for people and things. For a whole room with sun through its windows or its door, `daylight` in `rig/window.ts`.

**Sound.** Steps, voices (with the time of every syllable) and paper are written to `sounds.json` by themselves; add yours with `s.sound(t, id, { at, gain })`. `marks.json` has every head and label in picture coordinates for every frame, for cutting on a shape: give `s.pin` the place where the last shot left the word.

**Anything else.** `s.at(t, fn)` once, `s.each((t, dt) => ...)` before bodies are posed, `s.after(...)` when they are, `s.sim` and `s.v` are the game itself.

The film's own shots are `shots/01-*` to `16-*`, in the order of `film/edit.json`; `FILM.md` in the film folder says what each has to be. `shots/test-*.ts` are working examples: waking, run, ages, bread, letters, town.

## When a room is suddenly empty

If people, words, props and the ceiling are missing for some frames of a shot indoors, the lens is outside the room at those moments: the game shows a room to somebody outside it without anybody in it. Move the lens, or turn the stage (12c did it when the turn got its new speed). Look at the first and the last frame of a shot after every change of its path.

## The upright film

A shot is composed once, for 16:9. `tall.ts` says for every shot which window of that picture a phone gets: its middle, and how much higher than the wide picture it is, at any second. The eye does not move, so strokes still meet and cuts still land. Places in the picture (`pin`, `readFrom`, `onto`) are always those of the wide one, and `s.tall` is true for what has to be laid out in another way, as the wheel and the title are.

## Before a master

Run `--jumps`. The shutter is open over many steps of the game, so a hand that is somewhere else from one step to the next is on film twice. Fast things need `ticks: 48` or `64`, or their blur is a comb.

## An edit

```json
[{ "shot": "waking", "in": 0, "out": 5.8, "tail": 0.4 },
 { "shot": "bread", "in": 0.25, "out": 8, "lead": 0.3, "over": 6 }]
```

`in` and `out` are seconds of the shot, cut to the frame. `lead` and `tail` let its sounds begin before and go on after its picture. `over` is a fade of so many frames. A shot not yet made is a card with its name, so the length is always right.

## How a frame is made

The game ticks 16 times in a sixtieth of a second. Over the open half of it 64 pictures are taken, each at its own instant, through its own point of the lens, with the sun and one direction of the open sky at their own places, and added up in light. That gives motion blur, depth of field, soft shadow, shade under eaves and clean edges together. The colours are then printed as the game prints them, with a longer shoulder in the highlights and a little grain.

`data/letters.json` holds Noto Sans CJK Bold cut into jamo (`tools/letters.py`, needs fonttools and shapely).
