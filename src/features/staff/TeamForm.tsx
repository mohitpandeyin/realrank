"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Select, Textarea } from "@/components/ui/Field";
import styles from "@/features/support/Support.module.css";
import { updateStaff } from "./team-actions";
import type { StaffRole } from "@/server/auth/staff";

export function TeamForm({
  id,
  updated,
  role,
  status,
}: {
  id: string;
  updated: string;
  role: StaffRole;
  status: string;
}) {
  const [state, submit, pending] = useActionState(updateStaff.bind(null, id, updated), {});
  return (
    <form className={styles.form} action={submit}>
      <Field id="staff-decision" label="Decision">
        <Select id="staff-decision" name="decision">
          {status === "PENDING" && (
            <>
              <option value="APPROVE">Approve access</option>
              <option value="REQUEST_INFO">Request information</option>
              <option value="REJECT">Reject request</option>
            </>
          )}
          {status === "ACTIVE" && (
            <>
              <option value="CHANGE_ROLE">Change role</option>
              <option value="REQUIRE_SIGN_IN">Require fresh sign-in</option>
              <option value="DISABLE">Disable access</option>
            </>
          )}
          {status === "DISABLED" && <option value="REACTIVATE">Reactivate access</option>}
        </Select>
      </Field>
      <Field
        id="staff-role"
        label="Role"
        help="Applies to approval, role changes and reactivation."
      >
        <Select key={updated} id="staff-role" name="role" defaultValue={role}>
          <option value="reviewer">Reviewer</option>
          <option value="finance">Finance</option>
          <option value="administrator">Administrator</option>
        </Select>
      </Field>
      <Field id="staff-reason" label="Reason">
        <Textarea id="staff-reason" name="reason" required rows={3} maxLength={1000} />
      </Field>
      <p>
        Access changes take effect immediately and require a fresh sign-in with an authenticator.
      </p>
      {state.error && <p role="alert">{state.error}</p>}
      {state.notice && <p role="status">{state.notice}</p>}
      <Button type="submit" disabled={pending}>
        Record decision
      </Button>
    </form>
  );
}
