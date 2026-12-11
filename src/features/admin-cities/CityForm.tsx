"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Select, Textarea } from "@/components/ui/Field";
import styles from "@/features/support/Support.module.css";
import { updateCity } from "./actions";

export function CityForm({
  id,
  updated,
  status,
  active,
}: {
  id: string;
  updated: string;
  status: string;
  active: boolean;
}) {
  const [state, submit, pending] = useActionState(updateCity.bind(null, id, updated), {});
  return (
    <form className={styles.form} action={submit}>
      <Field id="city-decision" label="Catalogue status">
        <Select key={updated} id="city-decision" name="decision" defaultValue={status}>
          {active && <option value="AVAILABLE">Available</option>}
          <option value="REVIEW">Needs review</option>
          <option value="BLOCKED">Blocked</option>
        </Select>
      </Field>
      <Field id="city-reason" label="Source / review reason">
        <Textarea id="city-reason" name="reason" required rows={3} maxLength={1000} />
      </Field>
      <p>
        Review or block prevents new city selections. Existing public indexes and Rank totals remain
        intact.
      </p>
      {state.error && <p role="alert">{state.error}</p>}
      {state.notice && <p role="status">{state.notice}</p>}
      <Button type="submit" disabled={pending}>
        Record decision
      </Button>
    </form>
  );
}
