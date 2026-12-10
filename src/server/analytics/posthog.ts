import "server-only";

import { createHash } from "node:crypto";
import { z } from "zod";
import type { Metric } from "@/features/insights/metrics";

export const insightEventSchema = z.discriminatedUnion("event", [
  z
    .object({ event: z.literal("entity_profile_viewed"), entityId: z.uuid(), session: z.uuid() })
    .strict(),
  z
    .object({
      event: z.literal("portfolio_item_viewed"),
      entityId: z.uuid(),
      itemId: z.uuid(),
      session: z.uuid(),
    })
    .strict(),
  z
    .object({
      event: z.literal("contact_clicked"),
      entityId: z.uuid(),
      itemId: z.uuid().optional(),
      session: z.uuid(),
    })
    .strict(),
]);
export type InsightEvent = z.infer<typeof insightEventSchema>;

function region() {
  return process.env.POSTHOG_REGION === "eu" ? "eu" : "us";
}

export function captureEnabled() {
  return Boolean(
    process.env.POSTHOG_PROJECT_TOKEN &&
    (process.env.APP_ENV !== "test" || process.env.POSTHOG_ENABLE_TEST_CAPTURE === "true"),
  );
}

export async function captureInsight(event: InsightEvent, contactMethod: string) {
  const token = process.env.POSTHOG_PROJECT_TOKEN;
  if (!token || !captureEnabled()) return;
  const distinctId = createHash("sha256").update(event.session).digest("hex");
  const interval = event.event === "contact_clicked" ? 5000 : 30 * 60 * 1000;
  const digest = createHash("sha256")
    .update(
      [
        distinctId,
        event.event,
        event.entityId,
        "itemId" in event ? event.itemId : "",
        Math.floor(Date.now() / interval),
      ].join(":"),
    )
    .digest("hex");
  const uuid = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-a${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
  const response = await fetch(`https://${region()}.i.posthog.com/i/v0/e/`, {
    method: "POST",
    body: JSON.stringify({
      api_key: token,
      event: event.event,
      uuid,
      distinct_id: distinctId,
      properties: {
        schema_version: 1,
        entity_id: event.entityId,
        item_id: "itemId" in event ? event.itemId : undefined,
        contact_method: event.event === "contact_clicked" ? contactMethod : undefined,
        $process_person_profile: false,
        $geoip_disable: true,
      },
    }),
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error("Analytics capture rejected");
}

const rowsSchema = z.object({
  results: z.array(z.tuple([z.iso.date(), z.string(), z.coerce.number().int().nonnegative()])),
});

export async function queryInsights(
  entity: string,
  metric: Metric,
  from: string,
  to: string,
  item?: string,
) {
  const key = process.env.POSTHOG_QUERY_KEY;
  const project = process.env.POSTHOG_PROJECT_ID;
  if (!key || !project || !/^\d+$/.test(project)) return null;

  const entityId = z.uuid().parse(entity);
  const itemId = item ? z.uuid().parse(item) : undefined;
  const first = z.iso.date().parse(from);
  const last = z.iso.date().parse(to);
  const title = "Realrank owner insights";
  const reportDate = "toDate(toTimeZone(timestamp, 'Asia/Kolkata'))";
  const query = `
    SELECT toString(${reportDate}), event, count()
    FROM events WHERE properties.entity_id = '${entityId}'
    AND properties.schema_version = 1
    AND ${reportDate} BETWEEN toDate('${first}') AND toDate('${last}')
    AND event IN ('entity_profile_viewed','portfolio_item_viewed','contact_clicked')
    ${itemId ? `AND properties.item_id = '${itemId}'` : ""}
    GROUP BY 1, 2 ORDER BY 1 LIMIT 300
  `;
  const response = await fetch(`https://${region()}.posthog.com/api/projects/${project}/query/`, {
    method: "POST",
    body: JSON.stringify({ name: title, query: { kind: "HogQLQuery", query } }),
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(6000),
    cache: "no-store",
  });
  if (!response.ok) {
    console.warn("PostHog Insights query failed", { status: response.status });
    throw new Error("Analytics query rejected");
  }
  const { results } = rowsSchema.parse(await response.json());
  const totals = { entity_profile_viewed: 0, portfolio_item_viewed: 0, contact_clicked: 0 };
  const points = new Map<string, number>();
  for (const [date, event, count] of results) {
    if (!Object.hasOwn(totals, event)) continue;
    totals[event as Metric] += count;
    if (event === metric) points.set(date, count);
  }
  return { totals, points };
}
