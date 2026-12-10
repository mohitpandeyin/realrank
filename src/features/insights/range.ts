import { z } from "zod";

const oneDay = 86_400_000;
const formatDate = (value: number) => new Date(value).toISOString().slice(0, 10);
const dateValue = z.iso.date();

export const ranges = {
  "7": "7 days",
  "28": "28 days",
  "90": "3 months",
  custom: "Custom",
} as const;

export function insightRange(range: unknown, from: unknown, to: unknown, now = Date.now()) {
  const today = formatDate(now + 330 * 60_000);
  const todayValue = Date.parse(today);
  const start = dateValue.safeParse(from);
  const end = dateValue.safeParse(to);
  if (
    range === "custom" &&
    start.success &&
    end.success &&
    start.data <= end.data &&
    end.data <= today &&
    Date.parse(end.data) - Date.parse(start.data) < 92 * oneDay
  ) {
    return { range, from: start.data, to: end.data, invalid: false };
  }
  const days = range === "7" || range === "90" ? range : "28";
  const quarter = new Date(todayValue);
  quarter.setUTCDate(1);
  quarter.setUTCMonth(quarter.getUTCMonth() - 3);
  const lastOfQuarterStart = new Date(
    Date.UTC(quarter.getUTCFullYear(), quarter.getUTCMonth() + 1, 0),
  );
  quarter.setUTCDate(Math.min(Number(today.slice(-2)), lastOfQuarterStart.getUTCDate()));
  return {
    range: days,
    from:
      days === "90"
        ? formatDate(quarter.getTime() + oneDay)
        : formatDate(todayValue - (Number(days) - 1) * oneDay),
    to: today,
    invalid: range === "custom",
  };
}

export function insightDates(from: string, to: string) {
  const first = Date.parse(from);
  const last = Date.parse(to);
  return Array.from({ length: (last - first) / oneDay + 1 }, (_, index) =>
    formatDate(first + index * oneDay),
  );
}
