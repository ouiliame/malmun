import { join } from 'node:path';
import { defineConfig } from 'vite';
/** One page for one shot. film/shoot sets FILM_SHOT and the place to build to. */
export default defineConfig({ root: import.meta.dirname, base: './', logLevel: 'warn', resolve: { alias: { 'the-shot': join(import.meta.dirname, 'shots', `${process.env.FILM_SHOT}.ts`) } }, build: { target: 'es2024', chunkSizeWarningLimit: 9000, emptyOutDir: true, minify: false } });
