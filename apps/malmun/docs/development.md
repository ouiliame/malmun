# Development

The [README](../../../README.md#vision) says what the game is for. [GROWING.md](../GROWING.md) has the childhood: the timetable of a day and the interfaces between modules. [DESIGN.md](../DESIGN.md) describes the towns and their rules.

The simulation (`src/**/index.ts`) never touches three.js, the page, the clock or unseeded chance. Drawing and interface live in `view.ts` files and `src/ui`.

```
bun run dev        # development server on port 4790
bun run check      # types
bun run test           # everything headless, about four minutes
node scripts/play.ts 4795 "?city=yunpo&webgl" 1280 720   # holds a browser open and takes orders over HTTP
node scripts/shot.ts out.png "?city=clervanne&at=19&webgl" 1440 810 20
node scripts/prints.ts dist   # redraws the prints of the first screen when a plan changes
```

`tests/day.test.ts` lives the first day in both languages. `tests/korean/newcomer.txt` and `tests/french/newcomer.txt` hold about 775 sentences a beginner might say, with what each should mean, and `shipped.test.ts` beside them checks that they mean the same in the full town.

Address options: `?city=yunpo` or `?city=clervanne` skips the first screen, `&seed=salvane~one` gives Port-Salvane, `&at=20.5` sets the hour, `&sky=rain` the weather, `&quality=0` to `2` the detail, `&webgl` forces WebGL 2, and `&seed=two` lays out another town. A life started this way is not saved unless `&keep` is added.
