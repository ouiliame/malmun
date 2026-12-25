import type { View } from '../../core';
import { boards } from './boards';
import { doors } from './doors';
import { ground } from './ground';
import { herd } from './herd';
import { houses } from './houses';
/** Both cities at eye level: ground, houses, shops, signs, and everything standing in the street. */
const view: View = { id: 'streets', setup(v) { ground(v); houses(v); doors(v); boards(v); herd(v); } };
export default view;
