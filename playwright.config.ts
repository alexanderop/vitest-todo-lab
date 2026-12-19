import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'e2e',
  retries: 0,
  use: { baseURL: 'http://127.0.0.1:4893' },
  webServer: {
    command: 'pnpm dev --host 127.0.0.1 --port 4893 --strictPort',
    url: 'http://127.0.0.1:4893',
  },
  projects: [
    { name: 'desktop' },
    { name: 'mobile', use: { viewport: { width: 360, height: 800 } } },
  ],
})
