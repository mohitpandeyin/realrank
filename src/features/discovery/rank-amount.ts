export function initialRankAmount(value: string | string[] | undefined): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate || !/^[0-9]{1,9}$/.test(candidate)) return "10";

  const amount = BigInt(candidate);
  return amount >= 10n ? amount.toString() : "10";
}
