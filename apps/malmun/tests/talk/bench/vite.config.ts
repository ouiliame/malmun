import { defineConfig } from 'vite';
export default defineConfig({ root: import.meta.dirname, base: './', build: { target: 'es2023', chunkSizeWarningLimit: 4000 }, publicDir: false });
