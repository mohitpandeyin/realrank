import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("published projects, featured order and inventory filters stay consistent across public and owner views", async ({
  page,
  context,
  baseURL,
}, testInfo) => {
  test.skip(process.env.RR_E2E_SEEDED !== "1", "Requires disposable database");
  test.setTimeout(90_000);
  const connection = process.env.DATABASE_URL;
  if (!connection || new URL(connection).hostname !== "127.0.0.1")
    throw new Error("Local fixture only");
  const { Client } = await import("pg");
  const { createHash, randomUUID, randomBytes } = await import("node:crypto");
  const db = new Client({ connectionString: connection });
  const slug = "portfolio-qa-" + randomUUID();
  const owner = "00000000-0000-4000-8000-000000000003";
  const entity = randomUUID();
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  const city = "10000000-0000-4000-8000-000000000002";
  const ids = Array.from({ length: 7 }, () => randomUUID());
  const types = [
    "RESIDENTIAL",
    "COMMERCIAL",
    "LAND_PLOT",
    "RESIDENTIAL",
    "COMMERCIAL",
    null,
    "RESIDENTIAL",
  ];
  await db.connect();
  try {
    await db.query(
      "INSERT INTO entities (id,owner_account_id,public_name,public_slug,contact_phone_e164,publication_status,moderation_status) VALUES($1,$2,'Portfolio QA',$3,'+919999999993','PUBLISHED','APPROVED')",
      [entity, owner, slug],
    );
    const slot = (
      await db.query(
        "INSERT INTO city_slots(entity_id,slot_number,entitlement_source) VALUES($1,1,'INCLUDED') RETURNING id",
        [entity],
      )
    ).rows[0].id;
    await db.query(
      "INSERT INTO city_listings(entity_id,city_slot_id,city_id,activated_at,publication_status) VALUES($1,$2,$3,now(),'PUBLISHED')",
      [entity, slot, city],
    );
    async function addItem(index: number) {
      await db.query(
        "INSERT INTO portfolio_items(id,entity_id,title,public_slug,primary_category_id,publication_status,moderation_status,published_at,featured_order) VALUES($1,$2,$3,$4,(SELECT id FROM categories WHERE code=$5),'PUBLISHED','APPROVED',now(),$6)",
        [
          ids[index],
          entity,
          "Fixture project " + (index + 1),
          "project-" + (index + 1),
          types[index],
          index < 3 ? index + 1 : null,
        ],
      );
      await db.query(
        "INSERT INTO portfolio_item_cities(portfolio_item_id,city_id,is_primary) VALUES($1,$2,true)",
        [ids[index], city],
      );
    }
    for (let i = 0; i < 6; i++) await addItem(i);
    await db.query(
      "INSERT INTO owner_sessions(token_hash,owner_account_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",
      [hash, owner],
    );
    await context.addCookies([{ name: "rr_owner", value: token, url: baseURL! }]);
    const profile = "/entity/" + slug;
    const manage = "/manage?listing=" + slug;
    await page.goto(profile);
    const portfolio = page.getByRole("region", { name: "Portfolio", exact: true });
    await expect(portfolio.getByRole("group", { name: "Portfolio filters" })).toHaveCount(0);
    await addItem(6);
    await page.reload();
    const filters = portfolio.getByRole("group", { name: "Portfolio filters" });
    await expect(filters).toBeVisible();
    await expect(filters.getByRole("button", { name: "All", exact: true })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(portfolio.getByRole("listitem")).toHaveCount(7);
    await filters.getByRole("button", { name: "Commercial" }).click();
    await expect(portfolio.getByRole("listitem")).toHaveCount(2);
    await expect(portfolio.getByText("Fixture project 6", { exact: true })).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(profile + "$"));
    await filters.getByRole("button", { name: "Land & Plot" }).click();
    await expect(portfolio.getByRole("listitem")).toHaveCount(1);
    await filters.getByRole("button", { name: "All", exact: true }).click();
    await expect(portfolio.getByText("Fixture project 6", { exact: true })).toBeVisible();

    await page.goto(manage);
    await portfolio.getByRole("button", { name: "+ Add project", exact: true }).click();
    const add = page.getByRole("dialog", { name: "Add project" });
    const gallery = add.getByRole("region", { name: "Project photos" });
    const picker = gallery.getByLabel("Project photo files");
    const { default: sharp } = await import("sharp");
    const fixture = async (name: string, color: string) => ({
      name,
      mimeType: "image/png",
      buffer: await sharp({ create: { width: 80, height: 40, channels: 3, background: color } })
        .png()
        .toBuffer(),
    });
    await add.getByLabel("Project title").fill("Unsaved gallery preview");
    await picker.setInputFiles([
      await fixture("wide.png", "#ae5232"),
      await fixture("second.png", "#347e64"),
    ]);
    const photos = gallery.getByRole("button", { name: /^Photo [1-9]/ });
    const photoActions = gallery.getByRole("group", { name: "Selected photo actions" });
    await expect(photos).toHaveCount(2);
    await expect(photoActions).toHaveCount(0);
    await gallery.screenshot({
      path: testInfo.outputPath("project-photos.png"),
      animations: "disabled",
    });
    const firstUrl = await gallery.locator("li img").first().getAttribute("src");
    await photos.nth(1).click();
    await photoActions.getByRole("button", { name: "Move earlier" }).click();
    await expect(gallery.locator("li img").last()).toHaveAttribute("src", firstUrl!);
    await photoActions.getByRole("button", { name: "Replace" }).click({ noWaitAfter: true });
    await picker.setInputFiles(await fixture("replacement.png", "#274b9a"));
    await expect(photos).toHaveCount(2);
    await photoActions.getByRole("button", { name: "Edit", exact: true }).click();
    const crop = gallery.getByRole("region", { name: "Adjust photo" });
    await expect(crop.locator("canvas")).toBeVisible();
    await crop.getByRole("button", { name: "Rotate", exact: true }).click();
    await crop.getByRole("button", { name: "Crop photo", exact: true }).click();
    await expect(crop.getByRole("slider", { name: "Zoom" })).toBeEnabled();
    await crop.getByRole("button", { name: "Use photo", exact: true }).click();
    await expect
      .poll(() =>
        gallery
          .locator("li img")
          .first()
          .evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight]),
      )
      .toEqual([1200, 900]);
    await photos.last().click();
    await photoActions.getByRole("button", { name: "Remove" }).click();
    await expect(photoActions).toHaveCount(0);
    await expect(photos).toHaveCount(1);
    await add.getByRole("button", { name: "Save draft", exact: true }).click();
    await expect(add.getByRole("alert")).toHaveText("Photo storage is unavailable.");
    await expect(add.getByLabel("Project title")).toHaveValue("Unsaved gallery preview");
    await expect(photos).toHaveCount(1);
    expect(await add.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await add.getByRole("button", { name: "Close portfolio editor" }).click();
    await expect(portfolio.getByText("Unsaved gallery preview")).toHaveCount(0);

    const edit = portfolio.getByRole("button", { name: "Edit project: Fixture project 1" });
    await edit.click();
    let dialog = page.getByRole("dialog", { name: "Edit project" });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Project title").fill("Updated fixture project");
    await dialog.getByLabel("Description").fill("A private revision before review.");
    await dialog.getByRole("button", { name: "Save changes as draft" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(portfolio.getByText("Draft changes", { exact: true })).toBeVisible();
    await expect(portfolio.getByText("Fixture project 1", { exact: true })).toBeVisible();
    await page.goto(profile + "/portfolio/project-1");
    await expect(
      page.getByRole("heading", { name: "Fixture project 1", exact: true }),
    ).toBeVisible();
    await page.goto(manage);
    await portfolio.getByRole("button", { name: "Submit changes for review" }).click();
    await expect(portfolio.getByText("Changes in review", { exact: true })).toBeVisible();
    await edit.click();
    dialog = page.getByRole("dialog", { name: "Edit project" });
    await expect(dialog.getByText(/Changes are in review/)).toBeVisible();
    await expect(dialog.getByLabel("Project title")).toHaveCount(0);
    await dialog.getByText("Featured position", { exact: true }).click();
    await dialog.getByLabel("Featured on profile").selectOption("3");
    await dialog.getByRole("button", { name: "Save featured position" }).click();
    await expect(portfolio.getByText("Featured position saved.")).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await expect(edit).toBeFocused();

    // Exercise the same restricted database review routine used by staff.
    const revision = (
      await db.query(
        "SELECT id,public_slug FROM portfolio_items WHERE revision_of_id=$1 AND publication_status='DRAFT'",
        [ids[0]],
      )
    ).rows[0];
    await db.query(
      "SELECT rr_review_portfolio_item($1,'RETURN','Clarify the details.',ARRAY[]::uuid[])",
      [revision.id],
    );
    await page.reload();
    await expect(portfolio.getByText("Clarify the details.")).toBeVisible();
    await portfolio.getByRole("button", { name: "Submit changes for review" }).click();
    await expect(portfolio.getByText("Changes in review", { exact: true })).toBeVisible();
    await db.query(
      "SELECT rr_approve_portfolio_revision($1,'Approved test revision',ARRAY[]::uuid[])",
      [revision.id],
    );
    await page.goto(profile + "/portfolio/project-1");
    await expect(
      page.getByRole("heading", { name: "Updated fixture project", exact: true }),
    ).toBeVisible();
    expect((await page.request.get(profile + "/portfolio/" + revision.public_slug)).status()).toBe(
      404,
    );
    await page.goto(profile);
    const cards = portfolio.getByRole("listitem");
    await expect(cards).toHaveCount(7);
    await expect(cards.nth(0)).toContainText("Fixture project 2");
    await expect(cards.nth(1)).toContainText("Fixture project 3");
    await expect(cards.nth(2)).toContainText("Updated fixture project");
    for (const width of [320, 375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      const group = portfolio.getByRole("group", { name: "Portfolio filters" });
      await expect(group).toBeVisible();
      if (width >= 375)
        expect(await group.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
          true,
        );
      if (testInfo.project.name === "desktop-chromium" && (width === 375 || width === 1440)) {
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
        await page.screenshot({
          path: testInfo.outputPath("public-" + width + ".png"),
          animations: "disabled",
          fullPage: true,
        });
      }
    }
    await page.goto(manage);
    for (const width of [320, 375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(portfolio.getByRole("group", { name: "Portfolio filters" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      if (testInfo.project.name === "desktop-chromium" && (width === 375 || width === 1440)) {
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
        await page.screenshot({
          path: testInfo.outputPath("owner-" + width + ".png"),
          animations: "disabled",
          fullPage: true,
        });
      }
      await portfolio
        .getByRole("button", { name: "Edit project: Updated fixture project" })
        .click();
      dialog = page.getByRole("dialog", { name: "Edit project" });
      await dialog.getByText("Featured position", { exact: true }).click();
      await expect(dialog.getByLabel("Featured on profile")).toHaveValue("3");
      expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
        true,
      );
      if (width === 375 || width === 1440) {
        const audit = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        if (testInfo.project.name === "desktop-chromium") {
          await dialog.screenshot({
            path: testInfo.outputPath("edit-" + width + ".png"),
            animations: "disabled",
          });
        }
        expect(
          audit.violations.map(({ id, nodes }) => ({
            id,
            targets: nodes.map((node) => node.target),
          })),
        ).toEqual([]);
      }
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
    }
  } finally {
    await db.query("DELETE FROM owner_sessions WHERE token_hash=$1", [hash]);
    await db.end();
  }
});
