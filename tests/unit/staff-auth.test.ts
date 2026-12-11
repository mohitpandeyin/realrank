import { randomUUID } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";

import { staffIdentity } from "@/server/auth/staff";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("reads assurance claims only after Supabase confirms the exact bearer and subject", async () => {
  const id = randomUUID();
  const bearer = `header.${Buffer.from(JSON.stringify({ sub: id, aal: "aal2", iat: 1760000000 })).toString("base64url")}.signature`;
  vi.stubEnv("STAFF_SUPABASE_URL", "https://test-project.supabase.co");
  vi.stubEnv("STAFF_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
  const fetcher = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(
      Response.json({
        id: randomUUID(),
        email: "staff@example.test",
        email_confirmed_at: "2026-12-10",
      }),
    )
    .mockResolvedValueOnce(
      Response.json({ id, email: "staff@example.test", email_confirmed_at: "2026-12-10" }),
    );
  vi.stubGlobal("fetch", fetcher);

  await expect(staffIdentity(bearer)).resolves.toBeNull();
  await expect(staffIdentity(bearer)).resolves.toBeNull();
  await expect(staffIdentity(bearer)).resolves.toMatchObject({
    id,
    aal: "aal2",
    issuedAt: 1760000000,
  });
  expect(fetcher.mock.calls[0][1]?.headers).toMatchObject({ Authorization: `Bearer ${bearer}` });
});
