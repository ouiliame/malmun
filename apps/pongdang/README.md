# 퐁당

A small game in the browser: a night pond that does what Korean sound words say, and a paper boat with a flame to get across it.

Open `dist/index.html`. There's nothing to install or build, and it works offline.

Drag a word to choose where it happens, and tap it to say it. Each word has round dots, and the dots move. The rain keeps falling while its word is held.

On a keyboard, left and right move the word, up and down move the dot, Enter says it and Tab goes to the next word. The words can also be typed on a two-set Korean layout.

## How the pond works (this gives the game away)

<details>
<summary>Spoilers</summary>

Korean sound words come in pairs that differ only in their vowels. 퐁당 is a pebble going into water and 풍덩 is a boulder. The bright vowels ㅗ and ㅏ make the small, light word. The dark vowels ㅜ and ㅓ make the big, heavy one. In the printing of 1446 those letters were a line with a round dot on one side or the other, so here the line of ㅗ is the surface of the pond and pushing the dot under it turns 퐁 into 풍. The second vowel follows, because the vowels of these words agree.

조록조록 and 주룩주룩 are light and heavy rain, 보글보글 and 부글부글 a pot at a simmer and at a rolling boil. The pot arrives in its big form, so the rule has to be used backwards. ㅡ in 글 has no dot and doesn't change.

One way over: make the rain heavy where it already falls, behind the boat. The boat floats off the mud and drifts to the sandbar. Two or three boulders dropped one to two metres behind it usually lift it over. Closer boulders splash the flame out.

</details>

## What is computed

- **Water:** one-dimensional shallow water on 200 columns. Volume is conserved to rounding error, apart from rain, overflow and the room stones take up.
- **Stones:** they fall, displace their own volume and throw droplets on ballistic paths. How far the droplets go depends on the stone's size. A pile that rises too high sinks into the mud, so the pond can't be dammed for good.
- **Boat:** it's carried by the slope and speed of the water, with a light constant wind toward the house, so rain in the wrong place delays it but doesn't strand it.
- **Flame:** it goes out only when a raindrop or a droplet touches it.
- **Sound:** a trapped bubble rings at about 3.26 divided by its radius in metres. The page works out that radius from the stone or drop, using a ratio that was picked and not measured.
- **Pot:** a simple bubble model, much rougher than the water.

The pond runs at 1.75 times real speed. Heights are drawn 1.5 times too tall, and the drawn surface is smoothed; the computed water isn't. On a slow screen the page draws fewer pixels.

## Tests

`node test/engine.test.js` checks the pond. `PW=<playwright> CHROME=<chromium> node test/play.cjs <folder> [phone]` plays the whole crossing through the page, by keyboard or by touch at 390 px, and saves screenshots.

## Not done

- No Korean speaker has reviewed it. The three word pairs were checked in Korean Wiktionary.
- No person has played it yet. Whether someone who reads no Korean works out the rule is unknown.
- The sound has not been listened to, only generated.
- Frame rate has not been measured on a real phone or laptop. Typing in Korean and reduced motion are untested.
- A drizzle can also float the boat, and takes minutes.
