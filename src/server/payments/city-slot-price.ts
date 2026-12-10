import "server-only";

export function getCitySlotFeeRupees() {
  const key = process.env.RAZORPAY_KEY_ID;
  const price = key?.startsWith("rzp_test_")
    ? process.env.CITY_SLOT_TEST_PRICE_RUPEES
    : key?.startsWith("rzp_live_")
      ? process.env.CITY_SLOT_PRICE_RUPEES
      : undefined;
  return price && /^[1-9]\d{0,8}$/.test(price) ? price : null;
}
