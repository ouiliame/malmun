# Baat, Pal

A single sheet of 1,799 Chinese characters that you turn into Korean by writing sound laws from Cantonese. 八 is *baat* in Cantonese and 팔 (*pal*) in Korean. Join the t to the ㄹ and the law prints an ending on all 92 characters that end in t. Yellow is what your law predicts, blue is what Korean has, and the two together print nearly black.

Static and offline.

## Run

```
node build.mjs          # writes dist/, no dependencies
open dist/index.html    # works from file:// and from any subfolder
```

## Use

- Tap a Cantonese piece, then a Korean piece, or drag between them. Select two or three Cantonese pieces first for a narrower law.
- Tap any character to bring it to the bench. If its Korean is not open, touching a Korean outline offers the parts to predict from.
- The two rows of letters select a Cantonese start and ending without a character.
- Point at a law to see the characters it decides; select it to delete it, or to limit Unmatched to its misses. A law that newer or narrower ones have overridden everywhere is struck through.
- A character with one printed part shows that part at full size. "No ending" prints as a short rule under the character.
- On a phone the whole sheet stays above the bench. Slide a finger across it to browse, or pinch to zoom.
- Keys: arrows move on the sheet, 1 2 3 pick Cantonese pieces, Q W E pick Korean pieces, O opens, Backspace deletes the selected law, Esc clears.

A start is written with a hyphen (`g-`), so it can't be confused with an ending (`k`). ∅ means no start or no ending.

## How it works

`src/engine.js` finds, for each character and each Korean slot, the matching law with the most conditions. Between equals the newest wins. Predictions are recomputed from the list each time, so deleting a law restores the earlier state. The true Korean part shows only where a law has been applied, or on the bench for characters you opened.

`src/glyphs.js` draws the hangul from straight strokes and circles in six layouts. No Korean font is used.

The sheet runs in dictionary order, by radical, so a character's position doesn't give away its sound.

## Tests

```
node --test test/*.test.js
PLAYWRIGHT=.../playwright-core/index.mjs CHROME=.../chrome-headless-shell node test/page.mjs
```

The second drives the built page by mouse, touch and keyboard and saves screenshots to `shots/`.

## Limits

- Laws from Cantonese to Korean reach only so far. The best choice for every start and every rhyme gets 822 whole syllables exactly, because the vowels shifted a lot. That figure came with the data and is not recomputed here.
- Each character carries one Cantonese reading from Unicode, and a few are not the reading Korean corresponds to (徵, 易, 畫).
- Korean spelling changes at the start of words are not modelled. The compound list avoids them.
- English glosses are cut from dictionary definitions; long ones end in an ellipsis.

## Spoiler: what the sheet hides

No character here has a Cantonese start b, p, m or f together with an ending m or p. 法 犯 範 凡 品 start with the lips and keep a lip ending only in Korean. The usual historical explanation is that Cantonese lost the lip ending after a lip start. This still needs a source.

## Data and licences

Unicode 18.0 Unihan (kCantonese, kHangul education set, kDefinition); (c) Unicode, Inc., Unicode License v3. Characters are a subset of Noto Serif CJK, SIL Open Font License 1.1.
