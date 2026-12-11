"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Select, Textarea } from "@/components/ui/Field";
import styles from "@/features/support/Support.module.css";
import { updateEntity } from "./actions";

export function EntityForm({
  id,
  updated,
  suspend,
  restore,
}: {
  id: string;
  updated: string;
  suspend: boolean;
  restore: boolean;
}) {
  const [state, submit, pending] = useActionState(updateEntity.bind(null, id, updated), {});
  return (
    <form className={styles.form} action={submit}>
      <Field id="entity-decision" label="Decision">
        <Select id="entity-decision" name="decision">
          <option value="NOTE">Save note</option>
          <option value="REQUEST_CHANGES">Request changes</option>
          {suspend && <option value="SUSPEND">Suspend public listing</option>}
          {restore && <option value="RESTORE">Restore public listing</option>}
        </Select>
      </Field>
      <Field
        id="entity-reason"
        label="Reason / internal note"
        help="Required for every decision. Change requests are visible to the owner in My Profile. Other notes remain internal."
      >
        <Textarea id="entity-reason" name="reason" required rows={3} maxLength={1000} />
      </Field>
      <p>Suspension changes public availability, not payment or Rank history.</p>
      {state.error && <p role="alert">{state.error}</p>}
      {state.notice && <p role="status">{state.notice}</p>}
      <Button type="submit" variant="primary" disabled={pending}>
        Record decision
      </Button>
    </form>
  );
}
