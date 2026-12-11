"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Select, Textarea } from "@/components/ui/Field";
import styles from "@/features/support/Support.module.css";
import { updatePayment } from "./actions";
export function PaymentForm({
  id,
  updated,
  version,
  refund,
}: {
  id: string;
  updated: string;
  version: string | null;
  refund: boolean;
}) {
  const [state, submit, pending] = useActionState(
    updatePayment.bind(null, id, updated, version),
    {},
  );
  return (
    <form className={styles.form} action={submit}>
      <Field id="payment-decision" label="Decision">
        <Select id="payment-decision" name="decision">
          <option value="RECONCILED">Mark reconciled</option>
          <option value="ESCALATED">Escalate</option>
          {refund && <option value="REFUND_REQUESTED">Request refund review</option>}
        </Select>
      </Field>
      <Field
        id="payment-reason"
        label="Evidence / reason"
        help="Confirm the gateway evidence before recording a decision."
      >
        <Textarea id="payment-reason" name="reason" required rows={3} maxLength={1000} />
      </Field>
      <p>
        Refund requests are internal reviews only. No gateway refund or Rank adjustment is executed
        here.
      </p>
      {state.error && <p role="alert">{state.error}</p>}
      {state.notice && <p role="status">{state.notice}</p>}
      <Button type="submit" disabled={pending}>
        Record decision
      </Button>
    </form>
  );
}
