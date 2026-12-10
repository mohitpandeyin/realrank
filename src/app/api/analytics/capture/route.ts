import { sql } from "drizzle-orm";
import { cookies } from "next/headers";

import { captureEnabled, captureInsight, insightEventSchema } from "@/server/analytics/posthog";
import { ownerCookie } from "@/server/auth/paid-onboarding";
import { staffCookie } from "@/server/auth/staff";
import { getDatabase } from "@/server/db/client";

export async function POST(request: Request) {
  if (!captureEnabled()) return new Response(null, { status: 204 });
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host || ![`https://${host}`, `http://${host}`].includes(origin)) {
    return new Response(null, { status: 403 });
  }
  const cookieJar = await cookies();
  if (
    cookieJar.has(ownerCookie) ||
    cookieJar.has(staffCookie) ||
    request.headers.get("sec-gpc") === "1" ||
    request.headers.get("dnt") === "1" ||
    /bot|crawl|spider|headless/i.test(request.headers.get("user-agent") ?? "")
  ) {
    return new Response(null, { status: 204 });
  }

  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 1024) {
      await reader.cancel();
      return new Response(null, { status: 413 });
    }
    chunks.push(value);
  }
  let input: unknown;
  try {
    input = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return new Response(null, { status: 400 });
  }

  const event = insightEventSchema.safeParse(input);
  if (!event.success) return new Response(null, { status: 400 });
  const { entityId } = event.data;
  const itemId = "itemId" in event.data ? event.data.itemId : undefined;
  try {
    const target = await getDatabase().execute<{ contact_method: string }>(sql`
      SELECT e.contact_method FROM entities e
      WHERE e.id = ${entityId}::uuid AND e.publication_status = 'PUBLISHED' AND e.moderation_status = 'APPROVED'
      AND (${itemId ?? null}::uuid IS NULL OR EXISTS (
        SELECT 1 FROM portfolio_items p WHERE p.id = ${itemId ?? null}::uuid AND p.entity_id = e.id
          AND p.publication_status = 'PUBLISHED' AND p.moderation_status = 'APPROVED'
      ))
    `);
    if (!target.rows[0]) return new Response(null, { status: 404 });
    await captureInsight(event.data, target.rows[0].contact_method);
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
