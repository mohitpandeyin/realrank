"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/Button";
import { Field, Select, Textarea } from "@/components/ui/Field";
import type { TicketStatus } from "@/server/db/queries/staff-support";

import { ticketStatuses } from "./options";
import { updateTicket } from "./staff-actions";
import styles from "./Support.module.css";

export function TicketForm({ id, status }: { id: string; status: TicketStatus }) {
  const [state, submit, pending] = useActionState(updateTicket.bind(null, id, status), {});
  return (
    <form className={styles.form} action={submit}>
      <Field id="ticket-status" label="Status">
        <Select id="ticket-status" name="status" defaultValue={status}>
          {Object.entries(ticketStatuses).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="ticket-note" label="Internal note">
        <Textarea id="ticket-note" name="note" rows={3} maxLength={1000} />
      </Field>
      {state.error && <p role="alert">{state.error}</p>}
      {state.notice && <p role="status">{state.notice}</p>}
      <Button variant="primary" type="submit" disabled={pending}>
        Save update
      </Button>
    </form>
  );
}
