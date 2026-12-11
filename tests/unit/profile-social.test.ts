import { expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { getDatabase } from "@/server/db/client";
import { publicPortfolioItem, publicProjectDetails } from "@/server/db/queries/portfolio";
import { readOwnerSession, revokeOwnerSession } from "@/server/auth/paid-onboarding";
import { makePaymentToken, tokenDigest } from "@/server/payments/session-token";
import { safeSocialUrl } from "@/features/profile/social-links";
import { getPublicPosition, getOwnerPosition } from "@/server/db/queries/owner-position";
import { profileSocialLinks, saveSocialLink } from "@/server/db/queries/social-links";

it("allows only safe HTTPS profile links", () => {
  expect(safeSocialUrl("https://instagram.com/realrank")).toBe("https://instagram.com/realrank");
  expect(safeSocialUrl("javascript:alert(1)")).toBeNull();
  expect(safeSocialUrl("https://user:secret@example.test")).toBeNull();
  expect(safeSocialUrl("http://example.test")).toBeNull();
});
it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "shares public social links and positions while protecting owner writes",
  async () => {
    const owner = "00000000-0000-4000-8000-000000000001";
    const other = "00000000-0000-4000-8000-000000000002";
    const id = "20000000-0000-4000-8000-000000000001";
    const original = await profileSocialLinks(id);
    expect(original.some((l) => l.platform === "INSTAGRAM")).toBe(true);
    expect(await profileSocialLinks(id, other)).toEqual([]);
    const link = {
      id: "",
      platform: "LINKEDIN" as const,
      label: "QA link",
      url: "https://linkedin.com/company/realrank-qa",
    };
    expect(await saveSocialLink(other, id, link, null)).toHaveProperty("error");
    expect(await saveSocialLink(owner, id, link, null)).toHaveProperty("slug");
    const added = (await profileSocialLinks(id)).find((l) => l.label === "QA link")!;
    expect(added.url).toBe(link.url);
    expect(
      await saveSocialLink(owner, id, { ...link, label: "QA updated" }, added.id),
    ).toHaveProperty("slug");
    expect((await profileSocialLinks(id)).find((l) => l.id === added.id)?.label).toBe("QA updated");
    expect(await saveSocialLink(owner, id, null, added.id)).toHaveProperty("slug");
    expect(await profileSocialLinks(id)).toEqual(original);
    const publicIndex = await getPublicPosition(id);
    const ownerIndex = await getOwnerPosition(owner, id);
    expect(publicIndex.total).toBe(ownerIndex.total);
    expect(publicIndex.cities.length).toBeGreaterThan(0);
    expect(publicIndex.cities.map((c) => c.position)).toEqual(
      ownerIndex.cities.filter((c) => c.position).map((c) => String(c.position)),
    );
  },
);

it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "reads approved project data without exposing private projects",
  async () => {
    const item = await publicPortfolioItem("aarambh-realty", "aarambh-heights");
    expect(item).toBeTruthy();
    const details = await publicProjectDetails(item!.id);
    expect(details.configurations.length).toBeGreaterThan(0);
    expect(details.details?.status).toBeTruthy();
    const db = getDatabase();
    const hidden = await db.execute<{ id: string }>(
      sql`SELECT id FROM portfolio_items WHERE publication_status <> 'PUBLISHED' LIMIT 1`,
    );
    if (hidden.rows[0]) {
      expect(await publicProjectDetails(hidden.rows[0].id)).toEqual({
        details: undefined,
        configurations: [],
        amenities: [],
        registrations: [],
      });
    }
  },
);

it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "revokes only the owner session represented by the sign-out token",
  async () => {
    const db = getDatabase();
    const owner = "00000000-0000-4000-8000-000000000001";
    const a = makePaymentToken(),
      b = makePaymentToken();
    await db.execute(sql`INSERT INTO owner_sessions(token_hash,owner_account_id,expires_at) VALUES
      (${tokenDigest(a)},${owner}::uuid,now()+interval '1 hour'),
      (${tokenDigest(b)},${owner}::uuid,now()+interval '1 hour')`);
    await expect(readOwnerSession(a)).resolves.toEqual({ id: owner });
    await revokeOwnerSession(a);
    await expect(readOwnerSession(a)).resolves.toBeNull();
    await expect(readOwnerSession(b)).resolves.toEqual({ id: owner });
    await revokeOwnerSession(b);
  },
);
