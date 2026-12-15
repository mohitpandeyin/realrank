import { expect, test } from "@playwright/test";

const discoveryPath = process.env.RR_E2E_SEEDED === "1" ? "/indore" : "/";

test("home foundation renders without horizontal overflow", async ({ page }) => {
  await page.goto(discoveryPath);

  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "The Real Estate Discovery Index",
  );
  await expect(page.getByRole("link", { name: "Realrank home" })).toBeVisible();

  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(hasOverflow).toBe(false);
});

test("discovery filters stay stable and expose their selected state", async ({ page }) => {
  await page.goto(discoveryPath);

  const filters = page.locator('[aria-label="Filter the Realrank Index by category"]');
  await expect(filters.getByRole("link", { name: "All" })).toHaveAttribute("aria-current", "page");
  await expect(filters.getByRole("link")).toHaveText([
    "All",
    "Residential",
    "Commercial",
    "Land & Plot",
  ]);

  await filters.getByRole("link", { name: "Commercial" }).click();
  await expect(page).toHaveURL(/(?:category=|category\/)commercial/);
  await expect(
    page
      .locator('[aria-label="Filter the Realrank Index by category"]')
      .getByRole("link", { name: "Commercial" }),
  ).toHaveAttribute("aria-current", "page");
});

test("floating listing action appears only after the hero", async ({ page }) => {
  await page.goto(discoveryPath);

  const floatingAction = page.getByTestId("floating-list-entity");
  await expect(floatingAction).toHaveAttribute("aria-hidden", "true");

  const viewport = page.viewportSize();
  if (viewport && viewport.height > 400) await page.setViewportSize({ ...viewport, height: 400 });
  await page
    .locator("#rr-discovery-hero")
    .evaluate((hero) =>
      window.scrollTo(0, window.scrollY + hero.getBoundingClientRect().bottom + 8),
    );
  await expect(floatingAction).toHaveAttribute("aria-hidden", "false");
});

test("listing amount accepts free entry and buttons step to adjacent tens", async ({ page }) => {
  await page.goto(discoveryPath + "?amount=151#rr-entry-form");

  const hero = page.locator("#rr-discovery-hero");
  const amount = hero.getByLabel("Rank Amount, minimum 10 rupees");
  await expect(amount).toHaveValue("151");

  await hero.getByRole("button", { name: "Move to the next 10-rupee amount" }).click();
  await expect(amount).toHaveValue("160");

  await hero.getByRole("button", { name: "Move to the previous 10-rupee amount" }).click();
  await expect(amount).toHaveValue("150");
});

test("listing entry reports server validation without reaching checkout", async ({ page }) => {
  await page.goto(discoveryPath + "#rr-entry-form");

  const hero = page.locator("#rr-discovery-hero");
  await hero.getByLabel("Entity name").fill("A");
  await hero.getByLabel("Contact or WhatsApp number").fill("123");
  await hero.getByLabel("Rank Amount, minimum 10 rupees").fill("9");
  // Bypass native constraints in this test to exercise the server validation boundary.
  await hero.locator("form").evaluate((form: HTMLFormElement) => {
    form.noValidate = true;
  });
  await hero.getByRole("button", { name: "List your Entity" }).click();

  await expect(page.getByText("Enter an entity name with at least 2 characters.")).toBeVisible();
  await expect(page.getByText("Enter a valid 10-digit Indian mobile number.")).toBeVisible();
  await expect(page.getByText("Rank Amount must be at least ₹10.")).toBeVisible();
  await expect(hero.getByLabel("Entity name", { exact: true })).toBeFocused();
  await expect(hero.getByLabel("Entity name", { exact: true })).toHaveAccessibleDescription(
    "Enter an entity name with at least 2 characters.",
  );
  await expect(
    hero.getByLabel("Contact or WhatsApp number", { exact: true }),
  ).toHaveAccessibleDescription("Enter a valid 10-digit Indian mobile number.");
  await expect(hero.getByLabel("Rank Amount, minimum 10 rupees")).toHaveAccessibleDescription(
    /Rank Amount must be at least ₹10/,
  );
});

test("health endpoint exposes no operational detail", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual({ status: "ok" });
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response.headers()["x-frame-options"]).toBe("DENY");
  expect(response.headers()["content-security-policy"]).toContain("frame-ancestors");
});

test("Razorpay webhook rejects unsigned requests", async ({ request }) => {
  const response = await request.post("/api/webhooks/razorpay", {
    data: { event: "payment.captured", payload: {} },
  });
  expect(response.status()).toBe(401);
  expect(await response.json()).toEqual({ received: false });
});

test("canonical redirects use permanent redirect status", async ({ request }) => {
  const response = await request.get("/faq", { maxRedirects: 0 });
  expect(response.status()).toBe(308);
  expect(response.headers().location).toBe("/help");
});

test("admin records require an authenticated staff session", async ({ page }) => {
  for (const path of [
    "/admin",
    "/admin/entities",
    "/admin/payments",
    "/admin/cities",
    "/admin/support",
    "/admin/team",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/access$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Realrank operations" }),
    ).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Staff navigation" })).toHaveCount(0);
  }
});

test("owner pages require a verified session", async ({ page }) => {
  await page.goto("/manage");
  await expect(page).toHaveURL(/\/access$/);
  await expect(page.getByRole("navigation", { name: "Owner navigation" })).toHaveCount(0);
});

test("transaction shell keeps help accessible", async ({ page }) => {
  await page.goto("/access");
  const help = page.getByRole("button", { name: "Help" });
  await expect(help).toBeVisible();
  await help.focus();
  await help.press("Enter");
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Get help" })).toBeFocused();
  await menu.getByRole("menuitem", { name: "Get help" }).press("ArrowDown");
  await expect(menu.getByRole("menuitem", { name: "Report an issue" })).toBeFocused();
  await menu.getByRole("menuitem", { name: "Report an issue" }).press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(help).toBeFocused();
  await expect(page.getByRole("heading", { level: 1, name: "Manage your entity" })).toBeVisible();
});

test("Help menu routes to the combined support sections", async ({ page }) => {
  await page.goto("/how-it-works");
  await page.getByRole("button", { name: "Help" }).click();
  const menu = page.getByRole("menu");
  await menu.getByRole("menuitem", { name: "Report an issue" }).click();
  await expect(page).toHaveURL(/intent=report#rr-report-issue$/);
  await expect(page.getByRole("heading", { name: "Report an issue" })).toBeVisible();
  await page.getByRole("button", { name: "Help" }).click();
  await page.getByRole("menuitem", { name: "Ranking policy" }).click();
  await expect(page).toHaveURL(/\/ranking-policy$/);
});

test("payment status hides details without a checkout session", async ({ page }) => {
  await page.goto("/payment/status?checkout=00000000-0000-4000-8000-000000000001");
  await expect(page.getByRole("heading", { name: "Payment status unavailable" })).toBeVisible();
  await expect(page.getByText("Order number")).toHaveCount(0);
});

test("onboarding hides details without a checkout session", async ({ page }) => {
  await page.goto("/onboarding");
  await expect(
    page.getByRole("heading", { name: "Verification session unavailable" }),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});

test("launch policy pages are readable and staging stays out of search", async ({
  page,
  request,
}) => {
  await page.goto("/how-it-works");
  await expect(page.getByRole("heading", { name: "How Realrank works" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Build your presence" })).toBeVisible();
  await page.getByRole("link", { name: "Read the Ranking Policy" }).click();
  await expect(page.getByRole("heading", { name: "How positions are calculated" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain("Disallow: /");
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBe(true);
  expect(await sitemap.text()).not.toContain("<loc>");
});
