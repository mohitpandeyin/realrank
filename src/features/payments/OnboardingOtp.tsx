"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";

import { requestOnboardingCode, verifyOnboardingCode } from "./otp-actions";
import styles from "./Payment.module.css";
import { OtpDeliveryActions } from "@/features/auth/OtpDeliveryActions";
import { otpChannelName, type OtpChannel } from "@/features/auth/otp-channels";

export function OnboardingOtp({
  initialChannel,
  channels,
  lastFour,
}: {
  initialChannel: OtpChannel | null;
  channels: OtpChannel[];
  lastFour: string;
}) {
  const [sendStatus, sendAction, sending] = useActionState(requestOnboardingCode, {});
  const [error, verifyAction, verifying] = useActionState(verifyOnboardingCode, "");
  const active = sendStatus.channel ?? initialChannel ?? undefined;
  const showCode = active !== undefined;
  const codeInput = useRef<HTMLInputElement>(null);
  const previousChannel = useRef(active);
  useEffect(() => {
    if (previousChannel.current === active) return;
    previousChannel.current = active;
    if (codeInput.current) {
      codeInput.current.value = "";
      codeInput.current.focus();
    }
  }, [active]);

  return (
    <>
      <h1>{showCode ? "Verify your number" : "Complete your profile"}</h1>
      <p>
        {showCode
          ? `Enter the code sent by ${otpChannelName(active!)} to`
          : "Verify your mobile number to manage the listing, portfolio and ranking."}{" "}
        {showCode && <strong>+91 ••••••{lastFour}</strong>}
      </p>
      {!showCode && (
        <div className={styles.rrMaskedNumber}>
          <span>Mobile number</span>
          <strong>+91 ••••••{lastFour}</strong>
        </div>
      )}
      {showCode && (
        <form action={verifyAction} className={styles.rrOtpForm}>
          <label htmlFor="rr-otp-code">Verification code</label>
          <input
            ref={codeInput}
            id="rr-otp-code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{4}|[0-9]{6}"
            maxLength={6}
            placeholder="000000"
            aria-invalid={!!error}
            aria-describedby={error ? "rr-otp-error" : undefined}
            required
          />
          <Button variant="primary" disabled={sending || verifying}>
            {verifying ? "Verifying…" : "Verify and continue"}
          </Button>
          {error && (
            <p role="alert" id="rr-otp-error">
              {error}
            </p>
          )}
        </form>
      )}
      <form action={sendAction} className={showCode ? styles.rrRecovery : styles.rrOtpForm}>
        <OtpDeliveryActions channels={channels} active={active} pending={sending || verifying} />
        {sendStatus.message && <p role="status">{sendStatus.message}</p>}
      </form>
    </>
  );
}
