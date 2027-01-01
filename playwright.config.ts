import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  use: {
    baseURL: "http://localhost:3000",
    // Yerelde hazır bir Chromium varsa yolunu PW_CHROMIUM_PATH ile verin; yoksa `npx playwright install` kullanılır.
    ...(process.env.PW_CHROMIUM_PATH ? { launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } } : {}),
  },
  // CI üretim derlemesini sınar (önce `npm run build`); yerelde geliştirme sunucusu kullanılır.
  webServer: { command: process.env.CI ? "npm run start" : "npm run dev", url: "http://localhost:3000", reuseExistingServer: !process.env.CI, env: { DEMO_LOGIN: "1" } },
});
