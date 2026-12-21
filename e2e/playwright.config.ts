import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173'
const frontend = fileURLToPath(new URL('../frontend/dist', import.meta.url))
const backend = fileURLToPath(new URL('../backend', import.meta.url))

export default defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 45_000,
  forbidOnly: true,
  reporter: [
    [process.env.CI ? 'github' : 'list'],
    ['html', { open: 'never' }],
  ],
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node dist/index.js',
    cwd: backend,
    url: `${baseURL}/api/health`,
    env: { PORT: '4173', STATIC_DIR: frontend, NODE_ENV: 'test' },
    timeout: 30_000,
  },
})
