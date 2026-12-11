export function entityStatus(entity: { publication_status: string; moderation_status: string }) {
  if (entity.moderation_status === "RESTRICTED") return "Suspended";
  if (entity.moderation_status === "PENDING") return "Pending";
  if (entity.moderation_status === "REJECTED") return "Rejected";
  return entity.publication_status.charAt(0) + entity.publication_status.slice(1).toLowerCase();
}
export function rankAmount(paise: string) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(paise) / 100);
}
export function changedAt(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}
