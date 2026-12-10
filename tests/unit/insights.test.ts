import { randomUUID } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";

import { insightDates, insightRange } from "@/features/insights/range";
import { captureInsight, insightEventSchema, queryInsights } from "@/server/analytics/posthog";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("validates custom date bounds and uses the India calendar", () => {
  const now = Date.parse("2026-12-09T20:00:00Z");
  expect(insightRange("7", null, null, now)).toMatchObject({
    from: "2026-12-04",
    to: "2026-12-10",
  });
  expect(insightRange("custom", "2026-08-01", "2026-12-10", now).invalid).toBe(true);
  expect(insightRange("custom", "2026-12-10", "2026-12-10", now).invalid).toBe(false);
  expect(insightDates("2026-12-09", "2026-12-10")).toEqual(["2026-12-09", "2026-12-10"]);
});

it("rejects unexpected event fields and sends only scoped, pseudonymous event data", async () => {
  const event = {
    event: "portfolio_item_viewed",
    entityId: randomUUID(),
    itemId: randomUUID(),
    session: randomUUID(),
  } as const;
  expect(insightEventSchema.safeParse({ ...event, phone: "+919999999999" }).success).toBe(false);
  vi.stubEnv("APP_ENV", "development");
  vi.stubEnv("POSTHOG_PROJECT_TOKEN", "project-token");
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal("fetch", fetcher);

  await captureInsight(event, "WHATSAPP");
  const body = JSON.parse(String(fetcher.mock.calls[0][1]?.body));
  expect(body.properties).toEqual({
    schema_version: 1,
    entity_id: event.entityId,
    item_id: event.itemId,
    $process_person_profile: false,
    $geoip_disable: true,
  });
  expect(body.distinct_id).not.toBe(event.session);
  expect(body.properties).not.toHaveProperty("contact_method");
});

it("queries only the scoped entity and project and maps daily counts", async () => {
  vi.stubEnv("POSTHOG_PROJECT_ID", "123");
  vi.stubEnv("POSTHOG_QUERY_KEY", "query-key");
  const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json({
      results: [
        ["2026-12-09", "portfolio_item_viewed", 9],
        ["2026-12-09", "contact_clicked", 1],
      ],
    }),
  );
  vi.stubGlobal("fetch", fetcher);
  const entity = randomUUID();
  const item = randomUUID();
  const data = await queryInsights(
    entity,
    "portfolio_item_viewed",
    "2026-12-07",
    "2026-12-10",
    item,
  );
  const query = JSON.parse(String(fetcher.mock.calls[0][1]?.body)).query.query;
  expect(query.match(/toDate\(toTimeZone\(timestamp, 'Asia\/Kolkata'\)\)/g)).toHaveLength(2);
  expect(query).toContain(`properties.entity_id = '${entity}'`);
  expect(query).toContain(`properties.item_id = '${item}'`);
  expect(data?.points.get("2026-12-09")).toBe(9);
  expect(data?.totals.contact_clicked).toBe(1);
});
