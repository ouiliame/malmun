# Sound

The recordings in `takes/` are left out of this repository. `lines.py` lists every line and can record them again with an ElevenLabs key in `ELEVENLABS_API_KEY`, which costs money.

`./fit` puts every sound on the current edit in about 45 seconds. It reads `film/edit.json` and each shot's `sounds.json` and `marks.json`, and writes to `out/sound/`: `mix.wav`, `stem-{voices,murmur,score,foley,town}.wav` (they add up to the mix), `report.json`, and `with-sound.mp4`. `./fit --video FILE` lays it under another cut. Run it after `film/cut`, on the same shots.

Then `python look.py [from] [to]` draws the mix and `python check.py` transcribes it (use the interpreter in `fit`).

| File | |
|---|---|
| `score.py` | The music, in beats from the start of each shot. B major: the tune is the pitches of the mother's own take of 빵 먹고 싶어? 자, 여기 빵. |
| `voices.py` | Which take is which line, and how it is shaped. One voice plays Haru at every age; only the size of the head changes. |
| `shape.py` | `murk(line, u)`: 0 is the tune of the line and nothing else, 1 is the line. |
| `synth.py`, `foley.py`, `dsp.py` | Instruments, things, rooms. |
| `lines.py`, `takes/` | All takes, and `ledger.json` with every character spent (limit 6,000, enforced in `tts.py`). |
| `cast.py` | The audition. |

## What a shot can do for it

A logged event always wins over the time written in `fit.py`. Names it uses: `voice`, `silence` or `everything stops`, `breath.in`, `letters.land`, `letters.tap`, `paper.slap`, `knuckle`, `hinge`, `ring.roll`, `bowl.note`, `words.close`, `coin.*`, `latch`, `step`, `years`, `wave`, `ship`, `lids.shut`. An unknown name is made from the sort of word it is, or listed at the end of the run.

Nothing is laid into the three silences. An event that falls into one is left out and listed.

## The line that is not recorded yet

아빠, 몰래 따라오지 말고, 오늘은 같이 가. 빵 사러. (shot 11) is a stand-in: `dad()` in `voices.py` cuts it together from ten pieces of six takes of the same voice. The transcriber writes it down correctly, alone and in the mix; nobody has listened to it. To replace it: `python lines.py` buys `h-dad` (four takes, about 50 letters each, inside the limit), find the two halves with `hear.py` and put them in `DAD`.

## Checking single words

`check.py` listens to a window a little longer than the line, so words of one syllable (줘, 비, 빵) are lost among their neighbours there. Alone, 앉아, 우유, 좀 주라 and 빵, 알지 are all written down correctly.
