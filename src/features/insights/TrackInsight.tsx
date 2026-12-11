"use client";

import { useEffect } from "react";

import { ButtonLink } from "@/components/ui/Button";
import type { Metric } from "./metrics";

function capture(event: Metric, entityId: string, itemId?: string) {
  try {
    if (navigator.doNotTrack === "1") return;
    let session = sessionStorage.getItem("rr-insights-session");
    if (!session) {
      session = crypto.randomUUID();
      sessionStorage.setItem("rr-insights-session", session);
    }
    const key = `rr-event:${event}:${itemId ?? entityId}`;
    const now = Date.now();
    const interval = event === "contact_clicked" ? 5000 : 30 * 60 * 1000;
    if (now - Number(sessionStorage.getItem(key)) < interval) return;
    sessionStorage.setItem(key, String(now));
    void fetch("/api/analytics/capture", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, entityId, itemId, session }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Tracking is optional when storage or the network is unavailable.
  }
}

export function TrackView({ entityId, itemId }: { entityId: string; itemId?: string }) {
  useEffect(() => {
    capture(itemId ? "portfolio_item_viewed" : "entity_profile_viewed", entityId, itemId);
  }, [entityId, itemId]);
  return null;
}

export function TrackedContact({
  href,
  entityId,
  itemId,
  enabled,
  label = "Contact",
}: {
  href: string;
  entityId: string;
  itemId?: string;
  enabled: boolean;
  label?: string;
}) {
  return (
    <ButtonLink
      variant="primary"
      href={href}
      onClick={enabled ? () => capture("contact_clicked", entityId, itemId) : undefined}
    >
      {label}
    </ButtonLink>
  );
}
