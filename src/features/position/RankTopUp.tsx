"use client";

import { ArrowUpRight, Minus, Plus } from "lucide-react";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { formatRankAmount, stepRankAmount } from "@/features/listing-entry/amount";
import { initialListingEntryState } from "@/features/listing-entry/types";
import { useRazorpayCheckout } from "@/features/payments/useRazorpayCheckout";
import { startRankTopUp } from "./top-up-actions";
import styles from "./OwnerPosition.module.css";

export function RankTopUp({
  entityId,
  cities,
}: {
  entityId: string;
  cities: { slug: string; name: string; position: string; firstAmount: string }[];
}) {
  const [slug, setSlug] = useState(cities[0].slug);
  const [amount, setAmount] = useState("10");
  const [claimFirst, setClaimFirst] = useState(false);
  const city = cities.find(({ slug: candidate }) => candidate === slug) ?? cities[0];
  const [state, action, pending] = useActionState(
    startRankTopUp.bind(null, entityId),
    initialListingEntryState,
  );
  const checkoutError = useRazorpayCheckout(state.checkout, "Realrank Rank top-up");
  function setManualAmount(value: string) {
    setAmount(value);
    setClaimFirst(false);
  }
  return (
    <form action={action} className={styles.cityForm}>
      {cities.length > 1 ? (
        <>
          <label htmlFor="rr-top-up-city">Target city</label>
          <select
            id="rr-top-up-city"
            name="city"
            value={city.slug}
            onChange={(event) => {
              setSlug(event.target.value);
              setClaimFirst(false);
            }}
          >
            {cities.map(({ slug, name }) => (
              <option key={slug} value={slug}>
                {name}
              </option>
            ))}
          </select>
        </>
      ) : (
        <input type="hidden" name="city" value={city.slug} />
      )}
      <input type="hidden" name="claimFirst" value={String(claimFirst)} />
      <div className={styles.topUpRow}>
        <div className={styles.amountControls}>
          <Button
            type="button"
            aria-label="Decrease Rank amount"
            disabled={pending || Number(amount) <= 10}
            onClick={() => setManualAmount(stepRankAmount(amount, "decrease"))}
          >
            <Minus size={16} aria-hidden="true" />
          </Button>
          <input
            name="amount"
            aria-label="Rank top-up in rupees"
            value={amount}
            inputMode="numeric"
            pattern="[0-9]{1,9}"
            onChange={(event) => setManualAmount(event.target.value)}
            required
          />
          <Button
            type="button"
            aria-label="Increase Rank amount"
            disabled={pending}
            onClick={() => setManualAmount(stepRankAmount(amount, "increase"))}
          >
            <Plus size={16} aria-hidden="true" />
          </Button>
          {city.position !== "1" && (
            <Button
              type="button"
              aria-label={`Use ${formatRankAmount(city.firstAmount)} to claim #1 in ${city.name}`}
              title="Use the estimated first-place amount"
              onClick={() => {
                setAmount(city.firstAmount);
                setClaimFirst(true);
              }}
            >
              <ArrowUpRight size={16} aria-hidden="true" />
            </Button>
          )}
        </div>
        <Button
          variant="primary"
          type="submit"
          disabled={pending || !/^\d{1,9}$/.test(amount) || Number(amount) < 10}
        >
          {pending ? "Opening checkout…" : `Add ${formatRankAmount(amount || "0")} to Rank total`}
        </Button>
      </div>
      {claimFirst && (
        <small>
          Estimated #1 in {city.name}. Positions can change before payment is confirmed.
        </small>
      )}
      {(checkoutError || state.message) && <p role="alert">{checkoutError || state.message}</p>}
    </form>
  );
}
