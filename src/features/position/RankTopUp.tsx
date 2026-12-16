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
  firstAmount,
}: {
  entityId: string;
  firstAmount: string | null;
}) {
  const [amount, setAmount] = useState("10");
  const [claimFirst, setClaimFirst] = useState(false);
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
      <p className={styles.topUpHelp}>
        Top-ups add to your shared Rank total across all active cities.
      </p>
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
          {firstAmount && (
            <Button
              type="button"
              aria-label={`Use ${formatRankAmount(firstAmount)} for estimated #1 across active cities`}
              title="Estimate #1 across active cities"
              disabled={pending}
              onClick={() => {
                setAmount(firstAmount);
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
          Estimated #1 across active cities. Positions can change before payment is confirmed.
        </small>
      )}
      {(checkoutError || state.message) && <p role="alert">{checkoutError || state.message}</p>}
    </form>
  );
}
