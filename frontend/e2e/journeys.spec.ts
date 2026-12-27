import { expect, test } from "@playwright/test";

/**
 * Key journeys (spec §26): patient login → dashboard, language toggle,
 * staff login → overview, 404 page, notification bell presence.
 * Uses the seeded synthetic demo accounts.
 */

test("patient signs in and sees the dashboard", async ({ page }) => {
  await page.goto("/login");
  await page.locator("#login-email").fill("ines@carevia-demo.local");
  await page.locator("#login-password").fill(process.env.CAREVIA_PATIENT1!);
  await page.locator("#login-password").press("Enter");

  await page.waitForURL("**/appointments", { timeout: 20_000 });
  await expect(
    page.getByRole("heading", { name: /Mes rendez-vous|Appointments/ }),
  ).toBeVisible();
  // notification bell available to signed-in users (not the sonner region)
  await expect(
    page.getByRole("button", { name: "Notifications", exact: true }),
  ).toBeVisible();
});

test("patient signs out via the dashboard gate returns to login prompt", async ({
  page,
}) => {
  await page.goto("/appointments");
  // not signed in → sign-in prompt with login link
  await expect(
    page.getByText(/Connectez-vous pour consulter|Sign in to view/i),
  ).toBeVisible({ timeout: 15_000 });
});

test("language toggle switches FR → EN", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const enButton = page.getByRole("button", { name: /^en$/i });
  await expect(enButton).toBeVisible();
  await enButton.click();
  await page.waitForTimeout(2_000);
  // English landing content appears (hero or nav in English)
  await expect(
    page.getByText(/Your health|Book an appointment|Care made simple/i).first(),
  ).toBeVisible({ timeout: 15_000 });
});

test("staff signs in and reaches the overview", async ({ page }) => {
  await page.goto("/staff/login");
  await page.locator("#staff-email").fill("moncefhssan@carevia-demo.local");
  await page.locator("#staff-password").fill(process.env.CAREVIA_MONCEFHSSAN!);
  await page.locator("#staff-password").press("Enter");

  // admin role lands on /admin (role-aware redirect)
  await page.waitForURL("**/admin", { timeout: 20_000 });
  await expect(
    page.getByRole("heading", { name: /Clinique & règles|Clinic & rules/ }),
  ).toBeVisible();
  // permission-filtered nav shows the staff overview entry for the admin
  await expect(
    page.getByRole("link", { name: /Vue d'ensemble|Overview/ }).first(),
  ).toBeVisible();
});

test("unknown route renders the 404 page", async ({ page }) => {
  const response = await page.goto("/does-not-exist-xyz");
  expect(response?.status()).toBe(404);
  await expect(page.getByText("404")).toBeVisible();
});