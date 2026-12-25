import { chooseTown } from '../choose/index';
import { makePlan } from '../../../world/streets/plan';
import { Rng } from '../../../core';
import { TOWNS, type Town } from '../briefs';
import { furnishPlan } from '../furnish';
import { drawMap, drawWay } from '../map';
import '../view.css';
/** The first screen alone, or ?map=yunpo for the paper map. Build with: node scripts/towns.ts OUTDIR */
const root = document.getElementById('app')!, map = new URLSearchParams(location.search).get('map') as Town | null;
if (map) { const t = TOWNS[map], plan = makePlan(t.brief, t.seed('one')), made = furnishPlan(plan, map, Rng.of('preview')); root.innerHTML = '<div class="paper on"><div class="sheet"><canvas></canvas><canvas></canvas></div></div>'; const [a, b] = root.querySelectorAll('canvas'); void document.fonts.load(`20px "Hand ${plan.lang}"`, plan.brief.name.text).then(() => { drawMap(a, plan, map, 2, id => made.streets.get(id)!); drawWay(b, map, 2, { ...t.brief.arrival, y: 0 }, null); root.classList.add('ready'); }); }
else void chooseTown(root, 'one').then(c => { document.title = `${c.town} ${c.seed}`; });
