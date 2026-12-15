import { expect, test } from "@playwright/test";

/**
 * Mobile layout smoke (spec §20/§25 Phase 6): key public pages render and
 * stay usable at a 375px viewport. Runs only in the "mobile" project.
 */

test("@mobile landing renders on a phone viewport", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // booking CTA reachable
  await expect(
    page.getByRole("link", { name: /Prendre rendez-vous|Book/ }).first(),
  ).toBeVisible();
});

test("@mobile booking wizard renders on a phone viewport", async ({ page }) => {
  await page.goto("/book");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("button", { hasText: /min/ }).first()).toBeVisible({
    timeout: 15_000,
  });
});

test("@mobile login renders on a phone viewport", async ({ page }) => {
  await page.goto("/login");
  await expect(page.locator("#login-email")).toBeVisible();
  await expect(page.locator("#login-password")).toBeVisible();
});