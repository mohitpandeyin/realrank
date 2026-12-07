"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { completeSignIn, sendSignInCode } from "./sign-in-actions";
import styles from "./OwnerSignIn.module.css";

export function OwnerSignIn() {
  const [phone, setPhone] = useState("");
  const [request, send, sending] = useActionState(sendSignInCode, {});
  const [error, verify, verifying] = useActionState(completeSignIn, "");
  const showCode = request.phone === phone;
  const pending = sending || verifying;

  return (
    <>
      <form action={send} className={styles.rrForm}>
        <Field
          id="rr-owner-mobile"
          label="Mobile number"
          help="Use the number you previously verified."
        >
          <Input
            id="rr-owner-mobile"
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            aria-describedby="rr-owner-mobile-help"
            pattern="[6-9][0-9]{9}"
            maxLength={10}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            required
          />
        </Field>
        <Button type="submit" variant={showCode ? "outline" : "primary"} disabled={pending}>
          {sending ? "Sending…" : showCode ? "Resend code" : "Send code by SMS"}
        </Button>
        {request.message && (showCode || !request.phone) && <p role="status">{request.message}</p>}
      </form>
      {showCode && (
        <form action={verify} className={styles.rrForm}>
          <Field id="rr-owner-code" label="Verification code" error={error || undefined}>
            <Input
              id="rr-owner-code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{4}|[0-9]{6}"
              maxLength={6}
              required
              aria-invalid={!!error}
              aria-describedby={error ? "rr-owner-code-error" : undefined}
            />
          </Field>
          <Button type="submit" variant="primary" disabled={pending}>
            {verifying ? "Verifying…" : "Verify and continue"}
          </Button>
        </form>
      )}
    </>
  );
}
