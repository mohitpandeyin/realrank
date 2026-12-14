"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { completeSignIn, sendSignInCode } from "./sign-in-actions";
import styles from "./OwnerSignIn.module.css";
import { OtpDeliveryActions } from "./OtpDeliveryActions";
import { otpChannelName, type OtpChannel } from "./otp-channels";

export function OwnerSignIn({ channels }: { channels: OtpChannel[] }) {
  const [phone, setPhone] = useState("");
  const [editing, setEditing] = useState(false);
  const [request, send, sending] = useActionState(sendSignInCode, {});
  const [error, verify, verifying] = useActionState(completeSignIn, "");
  const showCode = !editing && request.phone === phone && request.channel !== undefined;
  const pending = sending || verifying;

  return showCode ? (
    <>
      <h1>Enter verification code</h1>
      <p>
        Enter the code requested by {otpChannelName(request.channel!)} for{" "}
        <strong>+91 ••••••{phone.slice(-4)}</strong>.{" "}
        <button
          type="button"
          className={styles.rrTextAction}
          disabled={pending}
          onClick={() => setEditing(true)}
        >
          Change
        </button>
      </p>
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
            placeholder="000000"
            aria-invalid={!!error}
            aria-describedby={error ? "rr-owner-code-error" : undefined}
          />
        </Field>
        <Button type="submit" variant="primary" disabled={pending}>
          {verifying ? "Verifying…" : "Verify and continue"}
        </Button>
      </form>
      <form action={send} className={styles.rrRecovery}>
        <input type="hidden" name="phone" value={phone} />
        <OtpDeliveryActions channels={channels} active={request.channel} pending={pending} />
        {request.message && <p role="status">{request.message}</p>}
      </form>
    </>
  ) : (
    <>
      <h1>Manage your entity</h1>
      <p>Sign in using the mobile number linked to your Realrank profile.</p>
      <form action={send} className={styles.rrForm} onSubmit={() => setEditing(false)}>
        <Field id="rr-owner-mobile" label="Mobile number">
          <Input
            id="rr-owner-mobile"
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="10-digit mobile number"
            pattern="[6-9][0-9]{9}"
            maxLength={10}
            value={phone}
            onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))}
            required
          />
        </Field>
        <OtpDeliveryActions channels={channels} pending={pending} />
        {!request.phone && request.message && <p role="status">{request.message}</p>}
      </form>
      <p className={styles.rrNewOwner}>
        New to Realrank? <Link href="/">List your entity</Link>
      </p>
    </>
  );
}
