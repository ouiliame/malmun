import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { setupFiles: ['tests/plain.ts'], testTimeout: 240000, include: ['src/**/*.test.ts', 'tests/**/*.test.ts'] } });
