# The look and the sound

**A travel poster you can walk into.** Both cities are drawn as if printed from a few flat inks: large quiet shapes, a sky wiped from deep to pale, one low sun, and shadows that are a second colour instead of a darker one. Nothing glows by day. After dark the paper is nearly black and light does the drawing.

| | Yunpo | Clervanne |
|---|---|---|
| Day | cobalt over celadon, concrete, painted walls | enamel blue over cream, limestone, zinc, shutter green |
| Shadow ink | blue-green | lavender slate |
| Dusk | persimmon | apricot |
| Lamps | white masts on avenues, sodium on lane poles | amber lanterns |
| Shop light | sign colours on wet asphalt | warm windows |
| Trees | plum in March, cherry in April, ginkgo yellow in late October | white and pink blossom in spring, ochre and rust in autumn |

Rules for anyone drawing something:

- Take materials from `v.service('look')`. They know rain, snow, night, and whether they are under a roof. Colours come by name from `palette.ts`.
- Any lit three.js material receives sky light, street lamps and room light, because these are an ordinary light in the scene (`CityLight`). Do not add point lights for lamps or rooms.
- One accent per object. If two things on one wall are saturated, one is wrong.
- Black never appears; the darkest thing is the shadow ink.

## Light

The sun and moon stand where they would for the date, the hour and the latitude, with French summer time, so June evenings in Clervanne last until ten. The moon is full at Chuseok and new at Lunar New Year. The sun that throws shadows is held between 7° and 51° so shadows are always long enough to read.

`lamps.ts` takes every street lamp and shop front and bakes their light into one map of the city seen from above: colour is lamplight, alpha is the height of the roof (or the ground). One lookup answers "am I indoors?" and "how bright is it here?", so a thousand lamps cost the same as one, rain stops at eaves, and wet streets can reflect the shapes of houses without a second render.

A square of land with an edge in it (a stream bank, a quay) takes the lowest height near it, so the foot of a slope is never taken for a room; `tests/light/lamps.test.ts` walks every open metre of both towns to check. Where no lamp reaches, the night sky gives more, so the edge of town can be walked. Dry streets smear their lamps faintly and carry the headlights of the nearest five vehicles.

The sun has two shadow maps (`shade.ts`): one for what stands still, drawn again after two metres or a fifth of a degree, and a small one for people and vehicles. Anything whose top group is named `people…` or `move…` goes in the second.

Walls say what they are made of by their colour (`walling` in `materials.ts`): brick, dressed stone or render in France; brick, board-marked concrete or small tile in Korea.

## Faces

In conversation `camera.ts` leaves the walking camera and asks `shot.ts` for a place from which the other face is really visible: either shoulder, four distances, round vehicles, tills and other heads, and with a street behind it sooner than a wall. Faces are drawn the same size every time. Your own body is left out while it would be in the way, and the other person turns to you.

## Weather

`weather.ts` is a pure function of seed, city and time. `sim.service('weather')` gives `now()`, `at(t)`, `forecast(day)`, `dark()`, `sun()` and `moon()`; `weather.changed` is on the bus.

## Sound

No recordings. `sound/make.ts` computes every sound; `sound/tune.ts` composes short pieces for a plucked zither and flute, or a felt piano and reed, then leaves a minute or two of the street alone. `v.service('sound').play(id, at?, gain?)` takes the names in `MAKE`; a shortened name such as `door` finds the nearest one.

N turns sound off and on. `sound.volume(0..1)` and `sound.muted(on)` are there for a settings screen.

## Pictures

Add to the address: `sky=clear|fair|overcast|rain|after|storm|snow|fog|dust`, `quality=0|1|2`, `at=19.5`.
