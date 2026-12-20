import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";

import { pastikanBasisDataUji } from "./tests/basis-data-uji";

// Nilainya diteruskan ke next build dan next start. Next.js tidak menimpa
// variabel yang sudah ada, sehingga .env pengembangan tidak terpakai.
config({ path: ".env.test", override: true, quiet: true });
pastikanBasisDataUji();

const PORT = 3100; // berbeda dari next dev
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1, // satu basis data uji bersama
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "setup", testMatch: /.*\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    // Di CI, build adalah langkah tersendiri sebelum Playwright.
    command: `${process.env.CI ? "" : "npm run build && "}npx next start -p ${PORT}`,
    url: `${baseURL}/masuk`,
    env: { BETTER_AUTH_URL: baseURL },
    reuseExistingServer: false, // server lain bisa memakai basis data lain
    timeout: 180_000,
  },
});
