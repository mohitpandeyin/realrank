import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("standalone coming soon page is responsive and does not expose staging navigation", async ({
  page,
}) => {
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const response = await page.goto("/coming-soon");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Coming soon." })).toBeVisible();
    await expect(page.getByRole("img", { name: "Realrank" })).toBeVisible();
    await expect(page.getByText("Currently in development")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.getByRole("link", { name: "Login" })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(result.violations).toEqual([]);
});
