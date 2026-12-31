import path from 'node:path'
import { defineConfig } from 'vitest/config'

const resolve = { alias: { '@': path.resolve(import.meta.dirname, 'src') } }

export default defineConfig({
  test: {
    projects: [
      {
        resolve,
        test: {
          name: 'unit',
          environment: 'jsdom',
          setupFiles: ['./src/test/setup.ts'],
          css: false,
          // The full-app tests can take over 5 seconds on a busy machine.
          testTimeout: 20_000,
          include: ['src/**/*.test.{ts,tsx}'],
        },
      },
      // Needs the Firestore emulator: run with `npm run test:rules`.
      { resolve, test: { name: 'rules', include: ['tests/rules/**/*.test.ts'] } },
    ],
  },
})
