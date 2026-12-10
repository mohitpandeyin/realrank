"use client";

import { useActionState, useState } from "react";
import { useRazorpayCheckout } from "@/features/payments/useRazorpayCheckout";
import { formatRankAmount } from "@/features/listing-entry/amount";
import { Button } from "@/components/ui/Button";
import type { ownerCityChoices } from "@/server/db/queries/owner-cities";
import { addCityAction } from "./city-actions";
import styles from "./OwnerPosition.module.css";

export function OwnerCities({
  entityId,
  choices,
  slotFee,
}: {
  entityId: string;
  slotFee: string | null;
  choices: Awaited<ReturnType<typeof ownerCityChoices>>;
}) {
  const [state, submit, pending] = useActionState(addCityAction.bind(null, entityId), {});
  const [city, setCity] = useState("");
  const [selected, setSelected] = useState("");
  const checkoutError = useRazorpayCheckout(state.checkout, "Realrank city slot");
  const canAssign = choices.used < 3 || choices.vacantPaid > 0;
  const canBuy = !canAssign && slotFee !== null;
  const canAdd = canAssign || canBuy;
  const listing =
    choices.listings.find(({ id }) => id === selected) ?? (canAdd ? null : choices.listings[0]);
  const purchasing = canBuy && !listing;
  const canManage = choices.cities.length > 0 && (canAdd || choices.listings.length > 0);

  return (
    <section className={styles.section} aria-labelledby="rr-owner-cities-title">
      <h2 id="rr-owner-cities-title">Cities</h2>
      <p>{choices.used} of 3 included cities used</p>
      {choices.vacantPaid > 0 && (
        <p>
          {choices.vacantPaid} paid {choices.vacantPaid === 1 ? "slot" : "slots"} available
        </p>
      )}
      {canManage && (
        <details>
          <summary>{canAdd ? "Add or change a city" : "Change a city"}</summary>
          <form action={submit} className={styles.cityForm}>
            <label htmlFor="rr-owner-city-slot">City slot</label>
            <select
              id="rr-owner-city-slot"
              value={listing?.id ?? ""}
              onChange={(event) => setSelected(event.target.value)}
            >
              {canAdd && <option value="">{canBuy ? "Buy a city slot" : "Add a city"}</option>}
              {choices.listings.map(({ id, name, slot }) => (
                <option key={id} value={id}>
                  City {slot} · {name}
                </option>
              ))}
            </select>
            {purchasing && (
              <>
                <input type="hidden" name="purchase" value="true" />
                <input type="hidden" name="fee" value={slotFee ?? ""} />
                <small>This one-time fee does not add to your Rank total.</small>
              </>
            )}
            {listing && <input type="hidden" name="listing" value={listing.id} />}
            <label htmlFor="rr-owner-add-city">{listing ? "Replace with" : "City"}</label>
            <select
              id="rr-owner-add-city"
              name="city"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              required
            >
              <option value="">Choose a city</option>
              {choices.cities.map(({ id, name, state }) => (
                <option key={id} value={id}>
                  {name}, {state}
                </option>
              ))}
            </select>
            <Button
              variant="primary"
              type="submit"
              disabled={pending || !choices.cities.some(({ id }) => id === city)}
            >
              {pending
                ? "Saving…"
                : listing
                  ? "Change city"
                  : purchasing
                    ? `Buy city slot for ${formatRankAmount(slotFee ?? "0")}`
                    : "Add city"}
            </Button>
          </form>
        </details>
      )}
      {(checkoutError || state.error) && <p role="alert">{checkoutError || state.error}</p>}
      {(state.added || state.replaced) && (
        <p role="status">{state.replaced ? "City changed." : "City added."}</p>
      )}
    </section>
  );
}
