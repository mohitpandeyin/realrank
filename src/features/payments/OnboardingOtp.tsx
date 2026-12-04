"use client";

import { useActionState } from "react";

import { requestOnboardingCode, verifyOnboardingCode } from "./otp-actions";
import styles from "./Payment.module.css";

export function OnboardingOtp({ hasCode }: { hasCode: boolean }) {
  const [sendStatus, sendAction, sending] = useActionState(requestOnboardingCode, "");
  const [error, verifyAction, verifying] = useActionState(verifyOnboardingCode, "");
  const showCode = hasCode || sendStatus === "Code sent by SMS.";

  return (
    <>
      {showCode && (
        <form action={verifyAction} className={styles.rrOtpForm}>
          <label htmlFor="rr-otp-code">Verification code</label>
          <input
            id="rr-otp-code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{4}|[0-9]{6}"
            maxLength={6}
            required
          />
          <button className={styles.rrPrimary} disabled={sending || verifying}>
            {verifying ? "Verifying…" : "Verify and continue"}
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
      <form action={sendAction}>
        <button className={showCode ? undefined : styles.rrPrimary} disabled={sending || verifying}>
          {sending ? "Sending…" : showCode ? "Resend code" : "Send code by SMS"}
        </button>
        {sendStatus && <p role="status">{sendStatus}</p>}
      </form>
    </>
  );
}
