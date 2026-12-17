import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./browser",
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3421",
    channel: "msedge",
    screenshot: "only-on-failure",
  },
  timeout: 45000,
});
