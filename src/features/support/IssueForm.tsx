"use client";

import { useActionState, useState } from "react";

import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";

import { submitIssue } from "./actions";
import {
  isIssueType,
  issueTypes,
  maxScreenshotBytes,
  type IssueType,
  type SupportSource,
} from "./options";
import styles from "./Support.module.css";

export function IssueForm({
  source,
  checkout,
  initialType,
}: {
  source: SupportSource;
  checkout?: string;
  initialType?: IssueType;
}) {
  const [state, submit, pending] = useActionState(submitIssue.bind(null, source, checkout), {});
  const [type, setType] = useState<IssueType | "">(initialType ?? "");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState("");
  const [fileError, setFileError] = useState(false);

  if (state.reference) {
    return (
      <div className={styles.confirmation} role="status">
        <strong>Issue submitted</strong>
        <p>Keep this reference if you contact support again.</p>
        <code>{state.reference}</code>
      </div>
    );
  }

  return (
    <form className={styles.form} action={submit}>
      <Field id="rr-issue-type" label="What do you need help with?">
        <Select
          id="rr-issue-type"
          name="type"
          required
          value={type}
          onChange={(event) => setType(isIssueType(event.target.value) ? event.target.value : "")}
        >
          <option value="">Choose an issue</option>
          {Object.entries(issueTypes).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      {type === "payment" && (
        <>
          <p>If money may have been deducted, wait for confirmation before paying again.</p>
          {checkout ? (
            <p>We’ll include the payment linked to this report.</p>
          ) : (
            <Field id="rr-issue-order" label="Order number (optional)">
              <Input
                id="rr-issue-order"
                name="order"
                maxLength={64}
                value={order}
                onChange={(event) => setOrder(event.target.value)}
              />
            </Field>
          )}
        </>
      )}
      <Field id="rr-issue-description" label="What happened?">
        <Textarea
          id="rr-issue-description"
          name="description"
          rows={4}
          required
          maxLength={1000}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
      </Field>
      <Field id="rr-issue-phone" label="Mobile number" help="We’ll use this number to reply.">
        <Input
          id="rr-issue-phone"
          name="phone"
          type="tel"
          inputMode="numeric"
          required
          autoComplete="tel-national"
          aria-describedby="rr-issue-phone-help"
          maxLength={10}
          pattern="[6-9][0-9]{9}"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
        />
      </Field>
      <Field
        id="rr-issue-screenshot"
        label="Add a screenshot (optional)"
        help="PNG, JPEG or WebP, up to 3 MB."
        error={fileError ? "Use a screenshot up to 3 MB." : undefined}
      >
        <Input
          id="rr-issue-screenshot"
          name="screenshot"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          aria-describedby={fileError ? "rr-issue-screenshot-error" : "rr-issue-screenshot-help"}
          onChange={(event) =>
            setFileError((event.target.files?.[0]?.size ?? 0) > maxScreenshotBytes)
          }
        />
      </Field>
      <p>Keep OTPs, passwords, UPI PINs and card details private.</p>
      {state.error && (
        <p role="alert" className={styles.error}>
          {state.error}
        </p>
      )}
      <Button type="submit" variant="primary" disabled={pending || fileError}>
        {pending ? "Submitting…" : "Submit issue"}
      </Button>
    </form>
  );
}
