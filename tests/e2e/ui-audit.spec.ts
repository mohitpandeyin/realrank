import { expect, test } from "@playwright/test";

test("public and transaction fallback routes have responsive gutters", async ({ page }) => {
  test.setTimeout(120_000);
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of [
      "/",
      "/access",
      "/admin/access",
      "/payment/status",
      "/onboarding",
      "/help",
      "/how-it-works",
      "/ranking-policy",
      "/refund-policy",
      "/privacy",
      "/terms",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `${path} at ${width}px`,
      ).toBe(true);
    }
  }
});

test("support topics and report form remain accessible with conditional payment details", async ({
  page,
}) => {
  await page.goto("/help");
  await page.getByText("Change cities or categories", { exact: true }).click();
  await expect(page.getByText("Choose up to three categories", { exact: false })).toBeVisible();
  await page.getByLabel("What do you need help with?").selectOption("payment");
  await expect(page.getByLabel("Order number (optional)")).toBeVisible();
  await page.getByLabel("What do you need help with?").selectOption("listing");
  await expect(page.getByLabel("Order number (optional)")).toHaveCount(0);
});

test("mobile discovery never hides access for returning owners", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Login", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Login", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Manage your entity" })).toBeVisible();
});

test("missing pages retain a real 404 with recovery", async ({ page, request }) => {
  // The generic unknown path needs no database in the development fixture.
  const response = await request.get("/unknown-ui-audit-fixture/nonexistent");
  expect(response.status()).toBe(404);
  await page.goto("/unknown-ui-audit-fixture/nonexistent");
  await expect(
    page.getByRole("heading", { name: "This page is no longer available" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Return to Realrank" })).toBeVisible();
});
