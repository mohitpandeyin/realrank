"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import type { ownerCityChoices } from "@/server/db/queries/owner-cities";
import { addCityAction } from "./city-actions";
import styles from "./OwnerPosition.module.css";

export function OwnerCities({
  entityId,
  choices,
}: {
  entityId: string;
  choices: Awaited<ReturnType<typeof ownerCityChoices>>;
}) {
  const [state, submit, pending] = useActionState(addCityAction.bind(null, entityId), {});
  const [city, setCity] = useState("");
  const [selected, setSelected] = useState("");
  const canAdd = choices.used < 3;
  const listing =
    choices.listings.find(({ id }) => id === selected) ?? (canAdd ? null : choices.listings[0]);
  const canManage = choices.cities.length > 0 && (canAdd || choices.listings.length > 0);

  return (
    <section className={styles.section} aria-labelledby="rr-owner-cities-title">
      <h2 id="rr-owner-cities-title">Cities</h2>
      <p>{choices.used} of 3 included cities used</p>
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
              {canAdd && <option value="">Add a city</option>}
              {choices.listings.map(({ id, name, slot }) => (
                <option key={id} value={id}>
                  City {slot} · {name}
                </option>
              ))}
            </select>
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
              {pending ? "Saving…" : listing ? "Change city" : "Add city"}
            </Button>
          </form>
        </details>
      )}
      {state.error && <p role="alert">{state.error}</p>}
      {(state.added || state.replaced) && (
        <p role="status">{state.replaced ? "City changed." : "City added."}</p>
      )}
    </section>
  );
}
