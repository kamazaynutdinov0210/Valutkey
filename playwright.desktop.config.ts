import { defineConfig } from '@playwright/test'

// Starts the real desktop program from desktop/. Build its page first: npm run desktop:page.
export default defineConfig({
  testDir: 'tests/desktop',
  forbidOnly: !!process.env.CI,
  workers: process.env.CI ? 1 : 2,
  timeout: 60_000,
  reporter: process.env.CI ? 'github' : 'list',
})
