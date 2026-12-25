# Omanke

An island you can walk around whose people speak a constructed language, and where the only way to learn it is to watch them.

You wake on a beach beside a boat with a hole in it. Six people and a bird live there through days, nights and two tides a day, and they talk about what they are doing, what they saw and what they were told. No translation is ever shown. You write guesses in a notebook, try them by speaking, and people answer what you actually said. Getting off the island depends on understanding one sentence.

**Spoiler warning:** [GRAMMAR.md](GRAMMAR.md) describes the whole language.

![Waking on the beach](shots/waking.webp)

## Art direction

The island is a colour woodblock print you can walk inside: flat blocks of indigo, moss, ochre and vermilion printed slightly out of register with an ink keyline, shadows carved as parallel gouges that follow the form, and paper grain over everything. Each kind of water is cut with its own line, so the tide is rows, standing water is rings, the stream is threads, the cave is falling drops and the headland is claws. Yellow is kept for fire, lamps and the visitor, and at night their light falls in hard-edged rings on the ground and in separate dashes on the sea.

## Run it

```sh
bun install
bun run build     # writes dist/index.html, one self-contained file
bun run test      # language, island, notebook and whole games, no browser
bun run check     # types
bun run play      # plays the built page to the end in Chromium, by keyboard and mouse
node scripts/touch.mjs   # the opening on a 390px touch screen
```

Open `dist/index.html` from any folder, or straight from disk. It makes no network requests. Progress and the notebook are kept in the browser; if the browser refuses storage, they last until the page is closed.

| | Keyboard and mouse | Touch |
|---|---|---|
| Walk | W A S D or arrows, Shift to run | drag on the left half |
| Look | drag, Q / R, wheel | drag on the right half |
| Point at something | click it | tap it |
| Pick up, fill, sit | E | the button beside the speech field |
| Speak | Enter, type or tap words, Enter again | tap the field, then tap words; the keyboard key opens a keyboard |
| Notebook | N | the notebook button |

After you speak, the letter keys go back to walking. Whoever is near you will name what you point at, or say what it is doing. In the notebook, tap between two letters to cut a word; the cut then applies to every word with that ending. Guesses appear under the words when people speak. Nothing marks them right or wrong.

## How the language is introduced

What people talk about grows with the story. Until the first thing Ore asks for is in his hands, the morning does not pass and people mention only what is in view, one new word at a time. Finished actions come next, and then news that was heard or guessed. A speaker's hands go with the ending: at the brow for what they saw, at the ear for what they were told, a shrug for a guess. On the last evening the same piece of news goes round the fire with all three.

## How it works

- `src/sim/language.ts` is the lexicon, generator and parser. Meaning goes to text and back through the same tables.
- `src/sim/world.ts` runs the day and the story. Each person keeps a record of what they saw, what they were told and what they inferred from traces, and can only speak from that record.
- `src/sim/island.ts` is the height of the land, used by walking, the tide and the drawing.
- `src/notebook.ts` holds your guesses and cuts, and `src/bookview.ts` draws them.
- `src/view/camera.ts` keeps the speaker, the thing pointed at and you in the picture. `src/view/speech.ts` places speech clear of faces. `src/view/snap.ts` takes the notebook's two-ink pictures with a camera of its own.
- `scripts/font.ts` cuts the island's alphabet and writes it as a TrueType font during the build.
- Models, textures, voices, water and music are all made in code, with Three.js as the renderer.

The tests check that:

- every sentence the grammar can form (over 100,000) parses back to the same meaning, and no word form is ambiguous;
- over three simulated days, with a visitor asking questions, each sentence is compared with a separate record at the moment it is said. That covers actions, water, places, plans and negatives. Whether a person truly could not have seen something they deny seeing is checked by separate cases;
- nobody eats a fish that does not exist;
- through forty last nights, only the true shore is ever said with the ending for what one was told;
- a player that only reads the sentences finishes from eight different starts, and one that trusts the guess ends up on the wrong shore.

## Not there yet

- The language has 14 nouns, 6 names and 22 verbs. It has no plurals, possession or joined clauses, so conversations stay short.
- No newcomer has learned it yet. The pace is set by counting new words, and has not been tried on people.
- Returning after closing the page restores the notebook, the story step and the hour, but not where people were.
- Speech is synthesised by simple rules and sounds like a small instrument more than a person.
- Frame rate has not been measured on a laptop or a phone. On an RTX 3090 one frame took about 1 ms of graphics time at 1440 × 900 and 4 ms at twice that density.
