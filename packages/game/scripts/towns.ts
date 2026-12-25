/** node scripts/towns.ts OUTDIR — builds only the first screen and the paper map, for looking at them without the 3D world. */
import { build } from 'vite'; import { resolve } from 'node:path';
await build({ root: resolve('src/places/gazetteer/preview'), base: './', configFile: false, logLevel: 'warn', build: { outDir: resolve(process.argv[2] ?? 'dist-towns'), emptyOutDir: true, target: 'es2023' } });
