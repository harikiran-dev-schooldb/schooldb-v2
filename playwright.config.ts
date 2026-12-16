import "dotenv/config";

import { defineConfig, devices } from "@playwright/test";

const externalBaseUrl = process.env.E2E_BASE_URL?.trim();
const baseURL = externalBaseUrl || "http://localhost:3000";
const authState = process.env.E2E_AUTH_STATE?.trim();
const studentAuthState = process.env.E2E_STUDENT_AUTH_STATE?.trim();
const isLocalBaseUrl = !externalBaseUrl || /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\/?$/i.test(externalBaseUrl);
const useProductionServer = process.env.E2E_PRODUCTION_SERVER === "true";
const localServerUrl = isLocalBaseUrl ? new URL(baseURL) : null;
const localServerHostname = localServerUrl?.hostname === "[::1]" ? "::1" : localServerUrl?.hostname || "localhost";
const localServerPort = localServerUrl?.port || "3000";
// The bundled headless shell can crash on macOS desktop form interactions.
// Use full bundled Chromium and serial workers for local Mac validation.
const localMac = isLocalBaseUrl && process.platform === "darwin";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  outputDir: "test-results",
  // Next dev/Turbopack can invalidate a mobile browser's HMR chunks while
  // another project is navigating. Serial local runs keep smoke failures
  // attributable to the app instead of the dev server's transient chunks.
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: localMac ? 1 : process.env.CI ? 2 : 1,
  failOnFlakyTests: Boolean(process.env.CI),
  reporter: process.env.CI
    ? [["line"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL,
    actionTimeout: 10_000,
    navigationTimeout: 30_000,
    // UI checks should exercise the current deployment, not a previously
    // cached immutable chunk. /sw.js is verified independently by the PWA test.
    serviceWorkers: "block",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "desktop-chromium",
      testMatch: /public-smoke\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        ...(localMac ? { channel: "chromium" as const } : {}),
        serviceWorkers: useProductionServer ? "allow" : "block",
      },
    },
    {
      name: "iphone-16-webkit",
      testMatch: /public-smoke\.spec\.ts/,
      use: {
        ...devices["iPhone 15 Pro"],
        viewport: { width: 393, height: 852 },
      },
    },
    {
      name: "iphone-17-webkit",
      testMatch: /public-smoke\.spec\.ts/,
      use: {
        ...devices["iPhone 15 Pro"],
        viewport: { width: 402, height: 874 },
      },
    },
    {
      name: "android-chromium",
      testMatch: /public-smoke\.spec\.ts/,
      use: { ...devices["Pixel 7"] },
    },
    {
      name: "tablet-chromium",
      testMatch: /public-smoke\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 820, height: 1180 },
        isMobile: true,
        hasTouch: true,
      },
    },
    ...(authState
      ? [
          {
            name: "authenticated-admin",
            testMatch: /(authenticated-workflows|financial-workflows)\.spec\.ts/,
            use: {
              ...devices["Desktop Chrome"],
              storageState: authState,
            },
          },
          {
            name: "authenticated-iphone-16",
            testMatch: /(authenticated-workflows|financial-workflows)\.spec\.ts/,
            use: {
              ...devices["iPhone 15 Pro"],
              viewport: { width: 393, height: 852 },
              storageState: authState,
            },
          },
          {
            name: "authenticated-tablet",
            testMatch: /(authenticated-workflows|financial-workflows)\.spec\.ts/,
            use: {
              ...devices["Desktop Chrome"],
              viewport: { width: 820, height: 1180 },
              isMobile: true,
              hasTouch: true,
              storageState: authState,
            },
          },
        ]
      : []),
    ...(studentAuthState
      ? [
          {
            name: "student-desktop",
            testMatch: /student-workspace\.spec\.ts/,
            use: {
              ...devices["Desktop Chrome"],
              ...(localMac ? { channel: "chromium" as const } : {}),
              storageState: studentAuthState,
              screenshot: "off" as const,
              trace: "off" as const,
              video: "off" as const,
            },
          },
          {
            name: "student-iphone",
            testMatch: /student-workspace\.spec\.ts/,
            use: {
              ...devices["iPhone 15 Pro"],
              viewport: { width: 393, height: 852 },
              storageState: studentAuthState,
              screenshot: "off" as const,
              trace: "off" as const,
              video: "off" as const,
            },
          },
        ]
      : []),
  ],
  webServer: isLocalBaseUrl
    ? {
        command: useProductionServer
          ? `npm run build && npm run start -- --hostname ${localServerHostname} --port ${localServerPort}`
          : `npm run dev -- --hostname ${localServerHostname} --port ${localServerPort}`,
        url: `${baseURL}/api/health`,
        reuseExistingServer: !process.env.CI,
        // A clean production build on the self-hosted ARM64 runner can take
        // more than four minutes before the health endpoint is available.
        // Allow final trace collection to finish before starting browser tests.
        timeout: 480_000,
        stdout: "pipe",
        stderr: "pipe",
      }
    : undefined,
});
