import { defineConfig } from 'vitest/config';

process.env.TEST_DATABASE_URL ??= 'postgres://postgres@localhost:5544/pani_guru_test';
const TEST_DATABASE_URL: string =
  process.env.TEST_DATABASE_URL ?? 'postgres://postgres@localhost:5544/pani_guru_test';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    globalSetup: ['./test/support/global-setup.ts'],
    // Suites share one database; run files one at a time.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: TEST_DATABASE_URL,
      TEST_DATABASE_URL,
      JWT_ACCESS_SECRET: 'test-access-secret-test-access-secret-0001',
      JWT_REFRESH_SECRET: 'test-refresh-secret-test-refresh-secret-01',
      FRONTEND_URL: 'http://localhost:3000',
    },
  },
});
