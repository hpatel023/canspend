import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['packages/*/test/**/*.test.ts', 'apps/web/test/**/*.test.ts', 'scripts/**/*.test.ts'], /* The checks run together and share the CPU. */ testTimeout: 30_000 },
});
