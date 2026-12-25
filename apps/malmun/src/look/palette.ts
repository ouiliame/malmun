import type { CityId } from '../core';
/** The city by name. Everything built takes its colour here. Written as print inks: matte, a little warm, never pure. */
export const PALETTE: Record<string, number> = {
  'wall.lime': 0xe8dabb, 'wall.chalk': 0xf0e9d8, 'wall.ochre': 0xdeb277, 'wall.brick': 0xb9644a, 'wall.concrete': 0xcac8bd, 'wall.celadon': 0xa3c4b2, 'wall.sky': 0xa3c0cf, 'wall.salmon': 0xe2a68a, 'wall.earth': 0xdac297, 'wall.white': 0xf3f0e4, 'wall.lilac': 0xb9b0c4, 'wall.butter': 0xead596,
  'roof.tile': 0x434c55, 'roof.zinc': 0x8296a5, 'roof.clay': 0xb8563a, 'roof.flat': 0x9ba08f, 'roof.sea': 0x2f7f88, 'roof.green': 0x5f8f78, 'roof.slate': 0x59646f, wood: 0x7d5236, 'wood.dark': 0x4a3427, 'wood.pale': 0xc9a472, 'door.green': 0x2c5f51, 'door.red': 0xa23b2d, 'door.blue': 0x315873, 'door.steel': 0x9aa3a4,
  road: 0x5d6165, asphalt: 0x5d6165, paving: 0xbbb2a1, cobble: 0x9d9384, dirt: 0xa88d66, grass: 0x7e9c55, dry: 0xb8ad69, pine: 0x37604f, plane: 0x7a9650, ginkgo: 0x9cab4a, vine: 0x6f8c44, sand: 0xd9c89e, mud: 0x8b8272, sea: 0x256a75, river: 0x47756d,
  'sign.red': 0xcf3d2b, 'sign.blue': 0x255f96, 'sign.yellow': 0xf0bb38, 'sign.green': 0x25805a, 'sign.white': 0xf6f1e2, 'sign.ink': 0x24313a, lamp: 0xffd39a, 'lamp.cool': 0xffe9cf, 'lamp.sodium': 0xffa855, plaster: 0xe8dfce, floor: 0xc9a877, 'floor.ondol': 0xd8b777, 'floor.oak': 0xb08a62, tile: 0xd9dfd8, steel: 0xb4bcbe, iron: 0x2e3436, brass: 0xd0a95a, paper: 0xf2ead7, celadon: 0x8fb9a6, persimmon: 0xe2703a, zinc: 0x8296a5, shutter: 0x4f7a78,
};
export type C3 = [number, number, number];
/** Sun height, zenith, middle, horizon, sun colour, sun strength, sky light, shade ink. Morning and evening have their own. */
export interface Key { alt: number; top: number; mid: number; low: number; sun: number; power: number; sky: number; shade: number }
const k = (alt: number, top: number, mid: number, low: number, sun: number, power: number, sky: number, shade: number): Key => ({ alt, top, mid, low, sun, power, sky, shade });
/** Yunpo: cobalt over celadon, persimmon at dusk. Clervanne: enamel blue over cream, apricot and lavender at dusk. */
export const SKIES: Record<CityId, { morning: Key[]; evening: Key[] }> = {
  yunpo: {
    morning: [k(-16, 0x081225, 0x10203a, 0x1c3148, 0x9fb6e0, 0, 0.42, 0x24365c), k(-6, 0x18305a, 0x3a5f80, 0x8d9aa0, 0x9fb6e0, 0, 0.66, 0x2c466c), k(0, 0x3a6da0, 0x8fb9bd, 0xf6c49a, 0xffa877, 0.7, 1.05, 0x3d6079), k(8, 0x2f7ab8, 0x86c0cf, 0xf5e2c0, 0xffd29a, 2.7, 1.35, 0x4a7288), k(25, 0x2170b6, 0x6db4d2, 0xdcebe2, 0xffeccb, 3.6, 1.6, 0x55808f), k(60, 0x1c69b2, 0x5fabd2, 0xd3e8e6, 0xfff5e2, 3.8, 1.7, 0x5a8593)],
    evening: [k(-16, 0x081225, 0x10203a, 0x1c3148, 0x9fb6e0, 0, 0.42, 0x24365c), k(-6, 0x152552, 0x46466f, 0xb0626a, 0x9fb6e0, 0, 0.66, 0x33406f), k(-1, 0x244685, 0x99708a, 0xf5834b, 0xff7a3c, 0.9, 1, 0x4a5680), k(7, 0x2f6fae, 0xb7b09f, 0xffbe72, 0xffad5c, 3.1, 1.3, 0x4d6c88), k(22, 0x2673b8, 0x76b8d0, 0xeee6c9, 0xffe3b0, 3.6, 1.55, 0x55808f), k(60, 0x1c69b2, 0x5fabd2, 0xd3e8e6, 0xfff5e2, 3.8, 1.7, 0x5a8593)],
  },
  clervanne: {
    morning: [k(-16, 0x0b1228, 0x18223f, 0x2a3450, 0xaab6dc, 0, 0.42, 0x2c3259), k(-6, 0x22345f, 0x5b6787, 0xa89ca2, 0xaab6dc, 0, 0.66, 0x3b4470), k(0, 0x4c76a8, 0xb3bcc2, 0xf9cfae, 0xffb48a, 0.7, 1.05, 0x545f86), k(8, 0x3f83bd, 0x9cc4d2, 0xf8e6c6, 0xffd6a2, 2.7, 1.35, 0x606f92), k(25, 0x2d78bd, 0x7eb8d8, 0xeeeadb, 0xffeed0, 3.6, 1.6, 0x6b7f9d), k(60, 0x2771ba, 0x70b0d8, 0xe6ece2, 0xfff6e4, 3.8, 1.7, 0x7088a2)],
    evening: [k(-16, 0x0b1228, 0x18223f, 0x2a3450, 0xaab6dc, 0, 0.42, 0x2c3259), k(-6, 0x232c5c, 0x5d4f7a, 0xb9717d, 0xaab6dc, 0, 0.66, 0x443f6e), k(-1, 0x3c5190, 0xab7f9e, 0xf79a66, 0xff8a52, 0.9, 1, 0x5a5586), k(7, 0x4a7fb6, 0xc9b9ac, 0xffcc88, 0xffb868, 3.1, 1.3, 0x63688f), k(22, 0x337cbd, 0x8cbdd4, 0xf5e8cc, 0xffe6b8, 3.6, 1.55, 0x6b7f9d), k(60, 0x2771ba, 0x70b0d8, 0xe6ece2, 0xfff6e4, 3.8, 1.7, 0x7088a2)],
  },
};
/** The two keys around a sun height, and how far between them. */
export function between(keys: Key[], alt: number): [Key, Key, number] { if (alt <= keys[0].alt) return [keys[0], keys[0], 0]; for (let i = 1; i < keys.length; i++) if (alt < keys[i].alt) return [keys[i - 1], keys[i], (alt - keys[i - 1].alt) / (keys[i].alt - keys[i - 1].alt)]; return [keys.at(-1)!, keys.at(-1)!, 0]; }
