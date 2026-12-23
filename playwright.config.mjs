import {defineConfig} from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list'], ['html', {open: 'never'}]],
  use: {
    baseURL: process.env.STATION_URL || 'http://127.0.0.1:4174/',
    contextOptions: {reducedMotion: 'reduce'},
    launchOptions: {executablePath: process.env.CHROME_BIN || undefined},
    trace: 'retain-on-failure',
  },
  projects: [320, 375, 1440].map(width => ({name: `chromium-${width}`, use: {viewport: {width, height: width === 320 ? 720 : width === 375 ? 812 : 1000}, hasTouch: width < 480}})),
  webServer: process.env.STATION_URL ? undefined : {
    command: 'python3 -m http.server 4174 --bind 127.0.0.1',
    url: 'http://127.0.0.1:4174/',
    reuseExistingServer: !process.env.CI,
  },
});
