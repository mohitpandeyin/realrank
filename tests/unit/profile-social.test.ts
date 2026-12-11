import { expect, it } from "vitest";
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
