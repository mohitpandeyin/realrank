"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import styles from "./StaffAccess.module.css";

import { requestStaffAccess, signInStaff, verifyStaff } from "./actions";

export function AccessForm() {
  const [registering, setRegistering] = useState(false);
  return (
    <div>
      <div className={styles.tabs} aria-label="Admin access options">
        <button type="button" aria-pressed={!registering} onClick={() => setRegistering(false)}>
          Log in
        </button>
        <button type="button" aria-pressed={registering} onClick={() => setRegistering(true)}>
          Request access
        </button>
      </div>
      {registering ? <RegistrationForm /> : <SignInForm />}
    </div>
  );
}

function RegistrationForm() {
  const [state, register, pending] = useActionState(requestStaffAccess, {});
  return (
    <form className={styles.form} action={register}>
      <Field id="request-email" label="Work email">
        <Input id="request-email" name="email" type="email" autoComplete="username" required />
      </Field>
      <Field id="request-password" label="Password" help="Use at least 12 characters.">
        <Input
          id="request-password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={128}
          required
          aria-describedby="request-password-help"
        />
      </Field>
      {state.error && <p role="alert">{state.error}</p>}
      {state.notice && <p role="status">{state.notice}</p>}
      <Button variant="primary" type="submit" disabled={pending}>
        Submit access request
      </Button>
      <p>Verify your email first. An existing administrator must approve your access.</p>
    </form>
  );
}

function SignInForm() {
  const [state, signIn, pending] = useActionState(signInStaff, {});

  if (state.factorId) return <AuthenticatorForm initial={state} />;

  return (
    <form className={styles.form} action={signIn}>
      <Field id="staff-email" label="Work email">
        <Input id="staff-email" name="email" type="email" autoComplete="username" required />
      </Field>
      <Field id="staff-password" label="Password">
        <Input
          id="staff-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </Field>
      {state.error && <p role="alert">{state.error}</p>}
      {state.notice && <p role="status">{state.notice}</p>}
      <Button variant="primary" type="submit" disabled={pending}>
        Log in
      </Button>
    </form>
  );
}

function AuthenticatorForm({ initial }: { initial: Awaited<ReturnType<typeof signInStaff>> }) {
  const [state, verify, pending] = useActionState(verifyStaff, initial);
  return (
    <form className={styles.form} action={verify}>
      <strong>Security check</strong>
      <p>Enter the six-digit code from your authenticator app.</p>
      {state.secret && (
        <div>
          <p>Add Realrank to your authenticator using this setup key.</p>
          <code>{state.secret}</code>
        </div>
      )}
      <Field id="staff-code" label="Authenticator code">
        <Input
          id="staff-code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          required
          pattern="[0-9]{6}"
          maxLength={6}
        />
      </Field>
      {state.error && <p role="alert">{state.error}</p>}
      <Button variant="primary" type="submit" disabled={pending}>
        Verify and continue
      </Button>
    </form>
  );
}
