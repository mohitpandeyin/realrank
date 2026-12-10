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
  const canAdd = choices.used < 3 && choices.cities.length > 0;

  return (
    <section className={styles.section} aria-labelledby="rr-owner-cities-title">
      <h2 id="rr-owner-cities-title">Cities</h2>
      <p>{choices.used} of 3 included cities used</p>
      {canAdd && (
        <details>
          <summary>Add a city</summary>
          <form action={submit} className={styles.cityForm}>
            <label htmlFor="rr-owner-add-city">City</label>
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
              {pending ? "Adding…" : "Add city"}
            </Button>
          </form>
        </details>
      )}
      {state.error && <p role="alert">{state.error}</p>}
      {state.added && <p role="status">City added.</p>}
    </section>
  );
}
