# White Horse 白馬

A twelve-page picture book written only in Classical Chinese, for a person who reads no Chinese, with a proof on the back of each page showing what an honest beginner could still believe at that point.

The book has ten characters: 馬 犬 白 黑 也 不 非 求 可 乎. It ends on 白馬非馬，可乎？, the opening line of the White Horse dialogue attributed to Gongsun Long, 3rd century BC. The reader answers with 可 or 不可, two words learned on pages 10 and 11.

## Open it

Run `node build.mjs`, then open `dist/index.html`. It is one file and needs no network. `dist/` is not kept in git.

- Pages turn from left to right, like a book bound on its right side: click, swipe right, or press the left arrow. The right arrow goes back. The first page turns whichever way it is pushed, and its corner lifts every few seconds until someone turns it.
- Tap a character to write a guess beside it, in any language. Guesses stay in the browser.
- The red seal turns the sheet over. On the back, select a page and lift it out; everything is computed again.

## Build it

```
node build.mjs            # writes dist/index.html
node --test test.mjs      # the model reader
PW=…/playwright-core CHROME=…/chrome-headless-shell node browser.mjs
```

There is nothing to install for the first two. `extract.py` made the fonts and glyph outlines and does not need to run again.

## How it works

Each file in `scenes/` holds one page: every animal's kind, colour, height, direction and place, and who says what. `src/render.mjs` draws the page from that file, and `src/reader.mjs` turns the same file into tests. Whether an animal counts as big comes from the height it is drawn at.

The model reader keeps every combination of meanings under which all pages so far are true. It assumes three things:

- A label is true of the animal beside it and of no other animal in that picture.
- Speakers tell the truth.
- The possible meanings are the ones in the list, which was written by hand. A meaning missing from the list is a doubt the proof cannot see.

非 could also mean "and" or "or" to someone who has only seen two animals side by side. The pictures on page 9 rule those out. 白馬非黑馬 stands beside a white mare with no black horse anywhere on the page, so it is not "and". 犬非馬 stands beside both a dog and a horse, so it is not "one or the other". A looser "or" that also allows both is true of any picture and is not ruled out; the proof side says so.

After that 非 has two readings left, "are not among" and "is not the same as". The red pictures beside it stand for them: a dot outside a ring, and a ring beside a square. No page separates them. 可 on the last page requires the second, 不可 requires the first, and both fit all eleven earlier pages.

On page 4, "big" is ruled out for 馬 twice: the foal is small, and the hound beside it is big without being called 馬. So changing the hound's height alone does not change where a word settles in the complete book. If the foal is big too, shrinking the hound leaves 馬 open to the end. With page 3 lifted out, the hound's height also changes what 犬 could mean. The tests cover each case, and check that the drawing uses the same number.

## Not known yet

No beginner has tested it. The real test is whether four of six people who read no Chinese can say what the last page asks.

Fonts: LXGW WenKai TC and Source Serif 4, both under the SIL Open Font License (`licences/`).
