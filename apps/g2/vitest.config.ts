import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // No tests yet in the spike: the glasses formatting comes with its tests in the next step
    passWithNoTests: true,
  },
})
