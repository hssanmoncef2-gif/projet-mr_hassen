import { expect, test } from "@playwright/test";

/**
 * Journey 1 (spec §26): guest books an appointment without an account and
 * receives a booking reference. Walks the real wizard UI against the real
 * backend (operational fixture data only).
 */
test("guest books through the wizard and gets a reference", async ({ page }) => {
  await page.goto("/book");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // 1. service: first service card button
  const serviceButton = page
    .locator("button", { hasText: /min/ })
    .first();
  await expect(serviceButton).toBeVisible({ timeout: 15_000 });
  await serviceButton.click();

  // 2. doctor: first doctor card
  const doctorButton = page.locator("button", { hasText: /^Dr\./ }).first();
  await expect(doctorButton).toBeVisible({ timeout: 15_000 });
  await doctorButton.click();

  // 3. date + slot: try upcoming dates until open slots appear
  const dateInput = page.locator("#book-date");
  await expect(dateInput).toBeVisible();

  let slotPicked = false;
  for (let offset = 2; offset <= 12 && !slotPicked; offset += 1) {
    const key = new Date(Date.now() + offset * 86_400_000)
      .toISOString()
      .slice(0, 10);
    await dateInput.fill(key);
    // wait for the availability fetch to settle
    await page.waitForTimeout(2_500);
    const slots = page.locator("button:not([disabled])", {
      hasText: /^\d{2}:\d{2}$/,
    });
    const count = await slots.count();
    if (count > 0) {
      await slots.first().click();
      slotPicked = true;
    }
  }
  expect(slotPicked, "no open slot found in the next 12 days").toBe(true);

  // 4. next → info step (guest form)
  await page.getByRole("button", { name: /Suivant|Next/ }).click();

  const stamp = Date.now();
  await page.locator("#book-name").fill("E2E Invité");
  await page.locator("#book-email").fill(`e2e-guest-${stamp}@carevia-e2e.local`);
  await page.locator("#book-phone").fill("+216 20 999 000");

  // 5. submit
  await page.getByRole("button", { name: /Confirmer|Confirm/ }).click();

  // 6. result: confirmation or pending message + reference
  await expect(
    page.getByText(/Rendez-vous confirmé|Demande envoyée|confirmed|pending/i),
  ).toBeVisible({ timeout: 20_000 });
  const reference = page.locator("p.font-mono").first();
  await expect(reference).toBeVisible();
  expect((await reference.textContent())?.trim().length).toBeGreaterThan(8);
});