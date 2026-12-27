import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/browser',
  workers: 1,
  timeout: 30000,
  use: {
    baseURL: 'http://127.0.0.1:4175',
    channel: process.env.PW_CHANNEL || 'chrome',
  },
  globalSetup: './tests/servers.ts',
})
