import { expect, test } from "@playwright/test";

test("signed-in patient sends their token when confirming a booking", async ({ page }) => {
  const day = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
  const startsAt = `${day}T10:00:00.000Z`;
  const endsAt = `${day}T10:30:00.000Z`;
  let authorization: string | undefined;

  await page.addInitScript(() => localStorage.setItem("carevia_at", "test-patient-token"));
  await page.route("**/api/auth/me", async (route) => {
    await route.fulfill({
      json: {
        user: {
          id: "patient-test",
          type: "PATIENT",
          email: "patient@carevia.com",
          firstName: "Test",
          lastName: "Patient",
          language: "fr",
        },
      },
    });
  });
  await page.route("**/api/availability?**", async (route) => {
    await route.fulfill({
      json: {
        status: "open",
        durationMin: 30,
        slots: [{ startsAt, endsAt, available: true }],
      },
    });
  });
  await page.route("**/api/appointments/book", async (route) => {
    authorization = route.request().headers().authorization;
    await route.fulfill({
      json: {
        reference: "patient-booking-test-reference",
        status: "CONFIRMED",
        startsAt,
        endsAt,
        message: "confirmed",
      },
    });
  });

  await page.goto("/book");
  await expect(page.getByRole("button", { name: /Se déconnecter|Sign out/ })).toBeVisible();
  await page.locator("button", { hasText: /min/ }).first().click();
  await page.locator("button", { hasText: /^Dr\./ }).first().click();
  await page.locator("#book-date").fill(day);
  await page.getByRole("button", { name: "10:00" }).click();
  await page.getByRole("button", { name: /Suivant|Next/ }).click();
  await page.getByRole("button", { name: /Confirmer|Confirm/ }).click();

  await expect(page.getByText("patient-booking-test-reference", { exact: true })).toBeVisible();
  expect(authorization).toBe("Bearer test-patient-token");
});
