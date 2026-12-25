# Living in Yunpo and Clervanne

A life game in two invented cities, one Korean and one French. You step off a train with a suitcase, a little money and almost none of the language. You rent a room, eat, work, make friends, fall in love, raise children. Almost everything is done by talking to people, and they act on what you actually said.

## The cities

**윤포 (Yunpo)** is a harbour town of 860 by 800 metres. A stream splits it, pines cover its hill, and the sea closes the south. Seven quarters: Station front, Inside the Wall (tiled courtyard houses), Ferry Market, Bow Quay, New Ground (apartment slabs, school, hospital), Pine Pass (painted houses up the stairs, the cheapest rent) and the Land's End flats, with reeds and a lighthouse. It grew from a ferry landing and a walled garrison, lost half its wall to the railway, and lives on fish, ship repair and pensions. People speak contemporary Seoul Korean.

**Clervanne** lies on a bend of the Mervaine, the same size. Station quarter, Old Town (timber fronts), Les Halles (iron market), the Tanners' bank, Bellevue (white blocks from 1968, the hospital), Faubourg Saint-Loup (low houses, gardens, a school) and the Slope, with vines and a ruined castle. Leather made it, the railway enlarged it, the last tannery closed in 1983, and the drying lofts are now studios.

**Port-Salvane** is a second French town, on the Mediterranean: a canal with a fish auction, a hill of cabins, and quarrels settled by jousting from boats. It runs on Clervanne's rules under its own plan.

About 10 minutes on foot from edge to edge. A four-stop metro crosses each city. Seoul, Busan, Paris and Lyon exist, elsewhere, in conversation.

## One rule

The simulation decides. There are no quests that wait and no lessons. Say 네 개 instead of 두 개 and four arrive, and you pay for four. Call a stranger *tu* and her face changes. A baker who saw you help her son tells her sister. English help has three levels (full, a hint when asked, none), changeable at any moment. Words you have met come back in signs, orders and other people's mouths.

## A first day in Yunpo

| Time | What happens |
|---|---|
| 08:20 | The train leaves. Station Road smells of anchovy broth. ₩420,000, a suitcase, hunger at six tenths. |
| 08:40 | A counter restaurant. You ask for one 김밥; the owner asks 여기서 드세요? and what you answer decides whether you get a plate or a bag. |
| 09:30 | The housing agent has a rooftop room in Pine Pass and a windowless one by the station. Deposit, monthly rent, which day. You can bargain, politely. |
| 11:00 | Up the stairs with the suitcase. Energy drops. The neighbour upstairs hears you. Greet her or don't; she remembers which. |
| 13:00 | Ferry Market for a pot, rice, a blanket. Prices soften for someone who comes back. |
| 15:00 | A card in the fish hall window: hands wanted at 4 a.m. The foreman asks two questions. |
| 18:30 | The bathhouse. Warmth and mood rise; the talk there is about you. |
| 20:00 | Signs come on. Rice at home, or a stool at a 호프 beside your neighbour's brother. |
| 23:00 | Sleep. The market sets its alarm for you. |

## A first day in Clervanne

| Time | What happens |
|---|---|
| 08:20 | The platform empties. €310. Say *bonjour* before anything else and the kiosk warms up; forget it and it doesn't. |
| 08:45 | *Un café et un croissant.* Standing at the counter costs less than sitting outside. |
| 09:30 | The agency wants a guarantor. The café owner's cousin has a room above the old tannery and wants to meet you first. |
| 12:10 | Half the shops close. You learn this at a locked door. Lunch is the *menu du jour* or bread and cheese by the river. |
| 14:00 | The bakery needs someone at 5 a.m.; the school needs someone at the gate at 16:30. |
| 16:30 | Children pour out. A boy has lost a glove. His mother asks whether you live here. |
| 18:00 | The market hall, last half hour: what is left is cheaper if you ask well. |
| 19:30 | Dinner at the neighbour's. Bring something. *On se tutoie ?* |
| 23:00 | The church counts eleven. The metro has stopped, so you walk. |

## Time and the year

The clock runs ten city seconds to one real second, slows to real time in conversation, and runs fast through sleep, shifts and rides you choose to skip. A day takes 30 to 60 minutes. Every month is one lived week, Monday to Sunday, so a season is 21 days and a year is 84; dates printed on the calendar are real ones and holidays fall on their proper date.

- **Spring**: arrival, papers, first room, first job, first name remembered.
- **Summer**: the sea or the river, late streets, Music Day and 14 July, work outdoors, first quarrels and first love.
- **Autumn**: Chuseok or the vine harvest, school year, moving in together, coats.
- **Winter**: heating bills, colds, kimchi-making or Christmas market, the year's debts and favours settled, Lunar New Year.

Over years: a better job or your own shop, a wedding attended by the people who like you, a child who picks up the local language faster than you did, parents who age, a town that remembers.

## The look

Clear daylight on matte colour, like a well-printed picture book: flat painted surfaces, one low sun, long soft shadows that turn cool instead of black. Yunpo is celadon, concrete, persimmon and signal-coloured signs that take over after dark. Clervanne is limestone, zinc, shutter green and brick, with lamps rather than neon. Evening is the best hour in both. The start screen is each city's own street plan, printed in two inks.

People are drawn whole, with faces, clothes for the weather and hands that do things. The interface is words on the picture, no panels unless you are talking: five thin bars, the time, the money, one prompt.

## How it is built

`src/core/contracts` holds every shared type; import from `src/core`. A `Module` (`index.ts`, headless) registers services, systems, actions and reactions. A `View` (`view.ts`) draws. Edit only your own folder; add events and services by declaration merging. A missing service stops the game at the start; tests that run a few modules alone get plain stand-ins from `tests/plain.ts`.

The simulation steps 20 times a second, never touches three.js, the DOM, `Date` or `Math.random`, and the same seed and inputs give the same life. The city plan is generated from the hand-made brief and the seed and is never saved. Save games hold only what changed.
