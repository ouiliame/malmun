# 말문: trailer

The trailer for *Growing up in Yunpo*, a life game played in Korean. 69.6 seconds, 26 shots, filmed inside the real game. A child learns the word for bread, goes to buy some, and grows up on the way.

`FILM.md` is the script: what each shot is for, its beats, its lens, and what has to stay the same from one shot to the next.

## Files

The finished videos are attached to this repository's first release. Everything large is made in `out/`, which is not in git.

| File | |
|---|---|
| `malmun-trailer.mp4` | The master. 1920x1080, 60 frames a second, H.264, stereo at -14 LUFS |
| `malmun-trailer-web.mp4` | The same picture for a web page, under 25 MB |
| `malmun-trailer-phone.mp4` | 1080x1920. Every shot has a frame of its own for this one |
| `malmun-trailer-phone-web.mp4` | The upright film under 25 MB |
| `poster.png`, `poster-phone.png` | The crossing at sunset, 3840x2160 and 2160x3840 |
| `contact-sheet.jpg`, `contact-sheet-phone.jpg` | Two frames a second, with their times |
| `cut-pairs.jpg` | The last and the first frame of every cut |
| `cut/final-wide.mov`, `cut/final-tall.mov` | Both films without sound, ProRes 4444, 2.4 GB each |
| `shots/`, `tall/` | One ProRes 4444 master for each shot, wide (64 pictures to a frame) and upright (32) |
| `sound/mix.wav`, `sound/stem-*.wav` | The mix, and the five stems that add up to it |
| `cut1.mp4`, `cut2.mp4`, `cut3.mp4` | Earlier cuts |

## Shoot a shot again

The film code is one folder up, in `film/`. It plays the game under the film's own clock and photographs it, so the same command always gives the same picture. `film/README.md` explains the whole rig.

```
film/shoot 10-town --sheet 12       # twelve moments of the shot, in under a minute
film/shoot 10-town --draft          # the shot at 960x540
film/shoot 10-town                  # its master, 64 pictures to a frame
film/shoot 10-town --tall --samples 32   # its upright master
```

Each shot is one file in `film/shots/`. The order and the lengths are in `film/edit.json`. Where the upright film looks in each shot is in `film/tall.ts`.

After a shot has changed, put the film together again:

```
./finish            # both films: cut, sound, web versions, contact sheets, checks
./finish --check    # only the checks
```

`finish` stops if a shot has no master, or if a master is older than the file it was shot from. Masters take one to four seconds a frame on the RTX 3090, depending on what else the computer is doing, so allow two to four hours for all of them.

The voice recordings are not in this repository, so `finish` cannot rebuild the sound without them. To change a voice or the music, see `sound/README.md`. `sound/fit` puts every sound on the current edit in under a minute.

The game has newer work in it than the version the film was shot from, so a new render will differ a little.

## What can be played, and what is a promise

The end card says *A game in development*. This is what the film shows, set against the game as it was on December 24, 2026.

| In the film | In the game |
|---|---|
| Waking, breakfast, the dog, the spilled milk, the kindergarten, the four words on the cross | Can be played, at five |
| The wheel at breakfast, with seven words on it | Can be played, on the first morning |
| 우유 brings milk, and 빵 brings 빵 먹고 싶어? 자, 여기 빵. | Can be played |
| A sign gives its meaning | By looking at it. In the film she points |
| The errand, with her father behind a newspaper | Can be played. In the game she buys bean sprouts with two thousand won. One coin and the bread are the film's |
| The harbour, the crossing, the hospital, the sea, the French town | All can be visited, as a grown-up in the older game or as a child in Yunpo |
| She is three at the first breakfast | Promise. The game begins at five |
| Eight, eleven, fifteen and thirty-one in the long walk | Promise. Five and six can be lived. The grown-up life is a separate game |
| Having a child, and choosing what to say to it on the wheel | Promise in this form. In the grown-up game people do have children, but the wheel belongs to the childhood |
| Words as solid letters, and names over the roofs | The film's own lettering |

## Korean to be confirmed

No native speaker has read or heard any of it.

**Lines that still have to be recorded.** What is heard now is a stand-in.

| Where | Line | Now |
|---|---|---|
| 0:43 | 아빠, 몰래 따라오지 말고, 오늘은 같이 가. 빵 사러. | Cut together from other takes of the same voice |
| 0:13 | 아이고, 말문 트였네! | Only 아이고 is heard |
| 0:26 | 빵 하나만 사 와. 알았지? | The older line, 빵, 알지? |

**Lines to read.**

- The wheel at 0:57: 밥부터 먹자 · 뭐라고? · 우유 줄까? · 이리 와 · 조금만 기다려 · 빵 먹고 싶어? · 잘했어!
- The answers in the walk: 빵! · 빵 사러 가요! · 엄마가 빵 사 오래요 · 빵 사러 가는 거 아니거든?
- Whether 말문 is a good name, and whether *the gate of words* is a fair way to say it in English.

## Credits

The game, its towns and its people: William Chen. Film, animation, lettering, music and effects were made for this trailer. The voices are synthetic, from ElevenLabs, and so are seven of the recorded noises (breath, a classroom, a table and the like). `sound/lines.py` says which voice speaks which line. The letters are cut from Noto Sans CJK (SIL Open Font License 1.1). The title 말문 is drawn. Nobody in it is a real person, and the shops and brands are invented.
