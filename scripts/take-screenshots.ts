import { test, expect } from "@playwright/test";

/**
 * SpendGuard screenshot script.
 *
 * Logs into a demo account and saves screenshots of each page to
 * docs/screenshots/. Run with:
 *
 *   npx playwright test scripts/take-screenshots.ts
 *
 * Prerequisites:
 *   npm install -D playwright @playwright/test
 *   npx playwright install chromium
 *   A running dev server (npm run dev) on http://localhost:3000
 *   A demo user already created in Supabase (see seed-demo.sql / scripts)
 *
 * Edit BASE_URL, DEMO_EMAIL, and DEMO_PASSWORD below before running.
 */

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
const DEMO_EMAIL = process.env.DEMO_EMAIL ?? "demo@spendguard.test";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "demo-password-change-me";

const SCREENSHOT_DIR = "docs/screenshots";

async function login(page) {
  await page.goto(`${BASE_URL}/login`);
  await page.fill('input[type="email"]', DEMO_EMAIL);
  await page.fill('input[type="password"]', DEMO_PASSWORD);
  await page.click('button:has-text("Sign in")');
  // Wait for redirect to dashboard
  await page.waitForURL(`${BASE_URL}/dashboard`, { timeout: 15000 });
}

test("capture SpendGuard screenshots", async ({ page }) => {
  await login(page);

  // Dashboard
  await page.goto(`${BASE_URL}/dashboard`);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/dashboard.png`, fullPage: true });

  // Subscriptions
  await page.goto(`${BASE_URL}/dashboard/subscriptions`);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/subscriptions.png`, fullPage: true });

  // Reports
  await page.goto(`${BASE_URL}/dashboard/reports`);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/reports.png`, fullPage: true });

  // Team
  await page.goto(`${BASE_URL}/dashboard/team`);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/team.png`, fullPage: true });

  // Invoices / upload
  await page.goto(`${BASE_URL}/dashboard/invoices`);
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/invoice-upload.png`, fullPage: true });

  // Login page (logged out)
  await page.context().clearCookies();
  await page.goto(`${BASE_URL}/login`);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/login.png`, fullPage: true });

  console.log("Screenshots saved to docs/screenshots/");
});
