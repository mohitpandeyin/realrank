export const issueTypes = {
  payment: "Payment",
  listing: "Listing or profile",
  rank: "Rank total or position",
  account: "Account or phone verification",
  city: "City or category",
  content: "Incorrect or abusive content",
  technical: "Technical problem",
  other: "Other",
} as const;

export type IssueType = keyof typeof issueTypes;
export type SupportSource = "public" | "owner" | "payment" | "account";

export function isIssueType(value: unknown): value is IssueType {
  return typeof value === "string" && Object.hasOwn(issueTypes, value);
}

export function supportSource(value: unknown): SupportSource {
  return value === "owner" || value === "payment" || value === "account" ? value : "public";
}
