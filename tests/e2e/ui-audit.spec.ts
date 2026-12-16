import AxeBuilder from "@axe-core/playwright";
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

test("seeded owner profile and project match the shared responsive flow", async ({
  page,
  context,
  baseURL,
}, testInfo) => {
  test.skip(process.env.RR_E2E_SEEDED !== "1", "Requires the disposable database");
  test.setTimeout(60_000);
  const connection = process.env.DATABASE_URL;
  if (!connection || new URL(connection).hostname !== "127.0.0.1")
    throw new Error("Only a local test database may be used");
  const { Client } = await import("pg");
  const { randomBytes, createHash } = await import("node:crypto");
  const db = new Client({ connectionString: connection });
  await db.connect();
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  const ownerId = "00000000-0000-4000-8000-000000000001";
  try {
    await db.query(
      "INSERT INTO owner_sessions(token_hash,owner_account_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",
      [hash, ownerId],
    );
    await context.addCookies([{ name: "rr_owner", value: token, url: baseURL! }]);
    for (const width of [320, 375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/manage?listing=aarambh-realty");
      await expect(
        page.getByRole("heading", { name: "Aarambh Realty", exact: true }),
      ).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      const profileActions = [
        page.getByRole("button", { name: "Edit profile", exact: true }),
        page.getByRole("link", { name: "View public listing", exact: true }),
      ];
      for (const control of profileActions) {
        await expect(control).toHaveCSS("background-color", "rgb(255, 255, 255)");
        await expect(control).toHaveCSS("border-top-style", "solid");
        await expect(control).toHaveCSS("border-top-width", "1px");
      }
      const rank = page.getByRole("region", { name: "Realrank Index", exact: true });
      await expect(rank.getByRole("combobox")).toHaveCount(0);
      await expect(
        rank.getByRole("list", { name: "City positions" }).getByRole("listitem"),
      ).toHaveCount(2);
      await expect(rank.getByRole("textbox", { name: "Rank top-up in rupees" })).toBeVisible();
      for (const trigger of ["Edit profile", "+ Add project", "Account"]) {
        const button = page.getByRole("button", { name: trigger, exact: true });
        await button.focus();
        await page.keyboard.press("Enter");
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeVisible();
        expect(await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
        expect(
          await dialog.evaluate(
            (e) => e.contains(document.activeElement) && e !== document.activeElement,
          ),
        ).toBe(true);
        const close = dialog.getByRole("button", { name: /^Close/ });
        await expect(close).toBeFocused();
        if (trigger === "Edit profile" && (width === 375 || width === 1440)) {
          const { default: sharp } = await import("sharp");
          const png = await sharp({
            create: { width: 16, height: 8, channels: 3, background: "#a34b30" },
          })
            .png()
            .toBuffer();
          const picker = dialog.getByLabel("Profile photo file");
          const mobile = testInfo.project.name === "mobile-chromium" && width === 375;
          if (mobile) {
            await picker.setInputFiles({
              name: "oversized.png",
              mimeType: "image/png",
              buffer: Buffer.alloc(3 * 1024 * 1024 + 1),
            });
            await expect(dialog.getByRole("alert")).toContainText("up to 3 MB");
          }
          await picker.setInputFiles({
            name: "profile-preview.png",
            mimeType: "image/png",
            buffer: png,
          });
          const crop = dialog.getByRole("region", { name: "Adjust photo" });
          const preview = crop.locator("canvas");
          await expect(preview).toBeFocused();
          expect(await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
          await expect(dialog.getByRole("button", { name: "Save changes" })).toBeDisabled();
          await preview.press("ArrowRight");
          const zoom = crop.getByRole("slider", { name: "Zoom" });
          await zoom.press("ArrowRight");
          await expect(zoom).toHaveValue("1.05");
          if (mobile) {
            await preview.scrollIntoViewIfNeeded();
            const box = (await preview.boundingBox())!;
            const x = box.x + box.width / 2;
            const y = box.y + box.height / 2;
            const touches = (halfDistance: number) => [
              { x: x - halfDistance, y, id: 1 },
              { x: x + halfDistance, y, id: 2 },
            ];
            const touch = await context.newCDPSession(page);
            try {
              await touch.send("Input.dispatchTouchEvent", {
                type: "touchStart",
                touchPoints: touches(25),
              });
              await touch.send("Input.dispatchTouchEvent", {
                type: "touchMove",
                touchPoints: touches(50),
              });
              await expect(zoom).toHaveValue("2.1");
              await touch.send("Input.dispatchTouchEvent", {
                type: "touchMove",
                touchPoints: touches(25),
              });
              await expect(zoom).toHaveValue("1.05");
            } finally {
              await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
              await touch.detach();
            }
          }
          await crop.getByRole("button", { name: "Fit whole image" }).click();
          await expect(zoom).toBeDisabled();
          const alpha = () =>
            preview.evaluate(
              (canvas: HTMLCanvasElement) =>
                canvas.getContext("2d")?.getImageData(20, 200, 1, 1).data[3],
            );
          await expect.poll(alpha).toBe(255);
          await crop.getByRole("button", { name: "Rotate" }).click();
          await expect.poll(alpha).toBe(0);
          await crop.getByRole("button", { name: "Use photo" }).click();
          await expect(dialog.locator('img[src^="blob:"]')).toBeVisible();
          await expect(dialog.getByRole("button", { name: "Save changes" })).toBeEnabled();
          await expect
            .poll(() =>
              dialog
                .locator('img[src^="blob:"]')
                .evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight]),
            )
            .toEqual([400, 400]);
          await dialog.getByRole("button", { name: "Discard selected photo" }).click();
          await expect(dialog.locator('img[src^="blob:"]')).toHaveCount(0);
          await close.focus();
        }
        if (width === 375 || width === 1440) {
          const audit = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
            .analyze();
          expect(
            audit.violations.map(({ id, nodes }) => ({
              id,
              targets: nodes.map((node) => node.target),
            })),
            trigger + " at " + width,
          ).toEqual([]);
        }
        await page.keyboard.press("Tab");
        expect(await dialog.evaluate((e) => e.contains(document.activeElement))).toBe(true);
        await page.keyboard.press("Escape");
        await expect(dialog).toHaveCount(0);
        await expect(button).toBeFocused();
      }
    }
    await page.getByRole("link", { name: "Position", exact: true }).click();
    await expect(page.getByRole("link", { name: "Position", exact: true })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await page.getByRole("link", { name: "Insights", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Insights", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Custom", exact: true }).click();
    await expect(page.getByLabel("Start date")).toBeVisible();
    await page.goto("/entity/aarambh-realty/portfolio/aarambh-heights");
    await expect(page.getByRole("heading", { name: "Configurations", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Share project" })).toBeVisible();
    await page.goto("/manage?listing=aarambh-realty");
    await page.getByRole("button", { name: "Account", exact: true }).click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL(/\/access$/);
    expect(
      (await db.query("SELECT 1 FROM owner_sessions WHERE token_hash=$1", [hash])).rowCount,
    ).toBe(0);
  } finally {
    await db.query("DELETE FROM owner_sessions WHERE token_hash=$1", [hash]);
    await db.end();
  }
});

test("home opens Indore instead of a city chooser and remembers the city", async ({
  page,
  context,
  baseURL,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Discovery");
  await expect(page.getByRole("button", { name: "Current city: Indore" })).toBeVisible();
  await page.getByRole("button", { name: "Current city: Indore" }).click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem", { name: "Add a city" })).toBeVisible();
  await menu.getByRole("menuitem", { name: "Add a city" }).click();
  await expect(page.getByRole("dialog", { name: "Add your city to Realrank" })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Search city or state" })).toBeVisible();
  if (process.env.RR_E2E_SEEDED === "1") {
    const search = page.getByRole("searchbox", { name: "Search city or state" });
    if (await page.evaluate(() => innerWidth <= 680)) {
      await expect(search).toHaveCSS("font-size", "16px");
    }
    await search.fill("Ujjain");
    const city = page.getByRole("button", { name: /Ujjain/ });
    await expect(city).toBeVisible();
    await expect(page.getByText(/cit(y|ies) found. Choose a result/)).toBeVisible();
    await search.press("Tab");
    await expect(city).toBeFocused();
    await city.press("Enter");
    await expect(search).toBeFocused();
    await expect(page.getByRole("searchbox", { name: "Search city or state" })).toHaveValue(
      "Ujjain",
    );
    await expect(page.locator("input[name=citySlug]")).toHaveValue("ujjain");
  }
  await page.getByRole("button", { name: "Close city chooser" }).click();
  await page.getByRole("button", { name: "Current city: Indore" }).click();
  if (process.env.RR_E2E_SEEDED === "1") {
    await page.getByRole("menuitem", { name: "Bhopal" }).click();
    await expect(page.getByRole("button", { name: "Current city: Bhopal" })).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Current city: Bhopal" })).toBeVisible();
    await page.getByRole("button", { name: "Current city: Bhopal" }).click();
    await page.getByRole("menuitem", { name: "Indore" }).click();
    await expect(page.getByRole("button", { name: "Current city: Indore" })).toBeVisible();
    await context.addCookies([
      { name: "rr_discovery_city", value: "unavailable-city", url: baseURL! },
    ]);
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Current city: Indore" })).toBeVisible();
  }
});

test("the More category menu is accessible outside the scrolling rail at all widths", async ({
  page,
}) => {
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    const more = page.getByRole("button", { name: "More filters" });
    await more.click();
    const rentals = page.getByRole("link", { name: "Rentals", exact: true });
    await expect(rentals).toBeVisible();
    const bounds = await rentals.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.height).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await page.getByRole("button", { name: "Close more filters" }).click();
    await expect(rentals).not.toBeVisible();
  }
});
