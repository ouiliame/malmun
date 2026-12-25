import type { Drama } from './story';
import { dino } from './dino';
import { errand } from './errand';
import { gran } from './gran';
import { newchild } from './newchild';
import { picnic } from './picnic';
import { rain } from './rain';
import { sports } from './sports';
import { tooth } from './tooth';
import { wish } from './wish';
export { ITEMS } from './items';
/** The small dramas of the first ten days. Which comes when is up to the weather, the week, and what you did. */
export const DRAMAS: Drama[] = [tooth, wish, rain, picnic, dino, errand, gran, newchild, sports];
