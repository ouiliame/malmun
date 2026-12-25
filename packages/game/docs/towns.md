# Living in Yunpo and Clervanne

This is the earlier game that Malmun grew out of. To play it, choose **Arrive** at the top right of the first screen.

A life game in the browser, played in Korean or French. You step off a train in an invented town with a suitcase and a little money, and you rent a room, eat, find work, make friends and raise a family by talking to the people who live there.

You type what you want to say, or build it from words and suggested lines, and people act on it. Ask for two bowls of soup and you are read back two bowls and the price. Say 아니요, 하나만 주세요 ("no, just one, please") and one arrives. English can stand under every line and sign, appear only when you ask, or stay off. You can change that at any time in the menu.

There are three towns: 윤포 (Yunpo), a Korean harbour; Clervanne, a French river town; and Port-Salvane, a French town on the Mediterranean. About a thousand people live in each. They have homes, jobs, families and opinions, and they go on with their day when you are elsewhere.

## Run it

```
bun install
bun run build
bunx vite preview --port 8000
```

Then open `http://localhost:8000` and choose a town. The game is static, uses relative paths and makes no network requests, so `dist/` can be served from any host or subfolder. Opening `dist/index.html` directly from the disk will not work, because browsers refuse module scripts from files.

It draws with WebGPU where the browser has it and with WebGL 2 otherwise. The menu can switch between them.

## Controls

| Key | What it does |
|---|---|
| WASD or arrows, Shift | walk, run |
| drag, Q and R | look around |
| E | do what the prompt says: talk, open, sit, eat, pay, sleep |
| I, M, J | bag, map, notebook of what is coming up |
| F, B | people you know, phrases you have met |
| H, G, N | how you feel, harmless trouble, sound |
| L | with English on request: read a sign |
| Esc | leave a conversation; menu, English help, saving |

On a phone, the left thumb walks, the right thumb looks, and the rest are buttons. Your life is saved in the browser every few hours of game time, when you leave through the menu, and when you hide the page. There is one saved life for each town.

## What works

- **A first day.** A passer-by offers to help and walks you to somewhere that is open. You order, sit down and eat, rent a room (you can bargain), shop, cook and sleep until the hour you choose.
- **The weeks after.** Neighbours to greet, jobs with shifts and wages, rent day, illness, invitations with a day and a place, friendship, love between adults, marriage, and children who grow up and move out. A year lasts 84 days.
- **People.** They remember what you told them, ask about it another day and pass it on. Politeness, and *vous* or *tu*, change how they treat you.
- **The town.** Every door opens, or tells you why it doesn't: a shop says when it opens. You can ask anybody the way. There is a metro, a bus, taxis, cars, scooters and bicycles.
- **Seasons.** Each month is one week, Monday to Sunday, with weather, holidays and trees on their own dates.

## What doesn't, yet

- You always arrive as an adult. The childhood above is a separate life.
- Opening your own shop works in the simulation, but nothing in the game leads you to it.
- Weddings, funerals and holidays bring guests, money and words, without a ceremony to watch.
- The town is thin in places. Only some of the market's stalls have a trader, restaurants are never full, and most of the homes are empty.
- Small talk on an unusual subject still gets "Ah oui ?" or "글쎄요". Long sentences with several clauses lose detail.
- The English under your own line is sometimes clumsy.
- Residents ride the metro but never drive.
- On the development machine, which was busy with other work, evening streets in Yunpo and Clervanne ran at 60 frames a second with about 10 ms of processor time a frame, on an RTX 3090. Port-Salvane at dusk ran at 26 to 46, and the reason has not been found. No ordinary laptop or real phone has been tried. WebGPU has only run on a software adapter.
- Nobody has listened to the sound.
