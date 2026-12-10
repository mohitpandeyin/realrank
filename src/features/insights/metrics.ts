export const insightMetrics = {
  entity_profile_viewed: "Profile views",
  portfolio_item_viewed: "Project views",
  contact_clicked: "Contact clicks",
} as const;
export type Metric = keyof typeof insightMetrics;

export function isMetric(value: unknown): value is Metric {
  return typeof value === "string" && Object.hasOwn(insightMetrics, value);
}
