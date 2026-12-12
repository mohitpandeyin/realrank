import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function audit(page: Page) {
  // On a cold development build Next may replace the document once while the
  // route is compiling. Only retry this transient navigation, never a violation.
  try {
    return await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !/context was destroyed|frame was detached|navigation/i.test(error.message)
    )
      throw error;
    await page.waitForLoadState("domcontentloaded");
    return await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
  }
}

for (const path of ["/", "/how-it-works", "/ranking-policy", "/help", "/access", "/admin/access"]) {
  test(`launch accessibility check for ${path}`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const results = await audit(page);
    expect(
      results.violations.map(({ id, nodes }) => ({
        id,
        targets: nodes.map((node) => node.target),
      })),
    ).toEqual([]);
  });
}

test("open Help menu meets automated accessibility checks", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Help" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  const results = await audit(page);
  expect(results.violations.map(({ id }) => id)).toEqual([]);
});
