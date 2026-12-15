import { expect, test } from "@playwright/test";

test("WhatsApp is first and SMS is an explicit secondary option for sign-in", async ({ page }) => {
  test.skip(process.env.RR_E2E_SEEDED !== "1", "Requires isolated dual-channel fixture settings");
  await page.goto("/access");
  const whatsapp = page.getByRole("button", { name: "Send code on WhatsApp" });
  const sms = page.getByRole("button", { name: "Send code by SMS" });
  await expect(whatsapp).toHaveAttribute("data-variant", "primary");
  await expect(sms).toHaveAttribute("data-variant", "outline");
  // An unknown, synthetic number cannot trigger an actual provider call.
  await page.getByRole("textbox", { name: "Mobile number" }).fill("8000000123");
  await whatsapp.click();
  await expect(page.getByRole("heading", { name: "Enter verification code" })).toBeVisible();
  await expect(page.getByText(/code requested by WhatsApp/)).toBeVisible();
  const code = page.getByLabel("Verification code");
  await expect(code).toBeFocused();
  await code.fill("123456");
  await expect(page.getByRole("button", { name: "Resend code" })).toBeVisible();
  await page.getByRole("button", { name: "Send by SMS" }).click();
  await expect(page.getByText(/code requested by SMS/)).toBeVisible();
  await expect(code).toBeFocused();
  await expect(code).toHaveValue("");
  await expect(page.getByRole("button", { name: "Send by WhatsApp" })).toBeVisible();
  await page.getByRole("button", { name: "Change", exact: true }).click();
  await expect(whatsapp).toBeVisible();
  await expect(sms).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Mobile number" })).toBeFocused();
});

test("paid onboarding keeps the payment-bound number and active channel on reload", async ({
  page,
  context,
  baseURL,
}) => {
  test.skip(process.env.RR_E2E_SEEDED !== "1", "Requires disposable database");
  const connection = process.env.DATABASE_URL;
  if (!connection || new URL(connection).hostname !== "127.0.0.1")
    throw new Error("Only an isolated local database may be used");
  const { Client } = await import("pg");
  const { createHash, randomBytes, randomUUID } = await import("node:crypto");
  const db = new Client({ connectionString: connection });
  const id = randomUUID();
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  await db.connect();
  try {
    await db.query("BEGIN");
    const entity = (
      await db.query(
        "INSERT INTO entities (public_name,public_slug,contact_phone_e164) VALUES ('OTP UI fixture',$1,'+918000000124') RETURNING id",
        ["otp-ui-" + id],
      )
    ).rows[0].id;
    const checkout = (
      await db.query(
        "INSERT INTO pending_checkouts (entity_id,requested_city_id,requested_contact_phone_e164,intent,status,idempotency_key,expires_at) SELECT $1,id,'+918000000124','NEW_ENTITY','CAPTURED',$2,now()+interval '15 minutes' FROM cities WHERE slug='indore' RETURNING id",
        [entity, id],
      )
    ).rows[0].id;
    const payment = (
      await db.query(
        "INSERT INTO payments (pending_checkout_id,entity_id,gateway_order_id,gateway_payment_id,captured_gross_paise,status,captured_at) VALUES ($1,$2,$3,$4,1000,'CAPTURED',now()) RETURNING id",
        [checkout, entity, "order_" + id, "pay_" + id],
      )
    ).rows[0].id;
    await db.query(
      "INSERT INTO payment_line_items (payment_id,purpose,entity_id,amount_paise,allocation_reference) VALUES ($1,'RANK_CONTRIBUTION',$2,1000,$3)",
      [payment, entity, id],
    );
    await db.query(
      "INSERT INTO payment_success_sessions (payment_id,entity_id,phone_e164,token_hash,expires_at) VALUES ($1,$2,'+918000000124',$3,now()+interval '15 minutes')",
      [payment, entity, hash],
    );
    await db.query("COMMIT");
    await context.addCookies([{ name: "rr_payment_onboarding", value: token, url: baseURL! }]);
    await page.goto("/onboarding");
    await expect(page.getByRole("button", { name: "Send code on WhatsApp" })).toHaveAttribute(
      "data-variant",
      "primary",
    );
    await expect(page.getByRole("button", { name: "Send code by SMS" })).toHaveAttribute(
      "data-variant",
      "outline",
    );
    await expect(page.getByText(/0124/)).toBeVisible();
    await db.query(
      "UPDATE payment_success_sessions SET otp_request_id='whatsapp:fixture' WHERE token_hash=$1",
      [hash],
    );
    await page.reload();
    await expect(page.getByText(/code sent by WhatsApp/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Send by SMS" })).toBeVisible();
    await db.query(
      "UPDATE payment_success_sessions SET otp_request_id='fixture-sms' WHERE token_hash=$1",
      [hash],
    );
    await page.reload();
    await expect(page.getByText(/code sent by SMS/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Send by WhatsApp" })).toBeVisible();
  } finally {
    await db.end();
  }
});
