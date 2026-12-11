"use client";

import { Check, Copy, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import styles from "./Payment.module.css";

export function StatusControls({
  orderReference,
  pending,
}: {
  orderReference: string;
  pending: boolean;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState("");
  const [auto, setAuto] = useState(true);
  const [refreshing, refresh] = useTransition();
  useEffect(() => {
    if (!pending) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 5_000);
    const timeout = window.setTimeout(() => {
      window.clearInterval(interval);
      setAuto(false);
    }, 60_000);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [pending, router]);

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(orderReference);
      setNotice("Order number copied.");
    } catch {
      setNotice("Select the order number to copy it manually.");
    }
  }

  return (
    <div className={styles.rrStatusControls}>
      <div className={styles.rrOrder}>
        <span>
          Order <code>{orderReference}</code>
        </span>
        <button
          className={styles.rrCopy}
          type="button"
          aria-label="Copy order number"
          title="Copy order number"
          onClick={copyReference}
        >
          {notice === "Order number copied." ? (
            <Check size={18} aria-hidden="true" />
          ) : (
            <Copy size={18} aria-hidden="true" />
          )}
        </button>
      </div>
      <span role="status" className={styles.rrNotice}>
        {notice}
      </span>
      {pending && (
        <>
          <p className={styles.rrAuto} role="status">
            {auto && <LoaderCircle size={15} aria-hidden="true" className={styles.rrSpin} />}{" "}
            {auto
              ? "Checking automatically…"
              : "Still awaiting confirmation. Check again when ready."}
          </p>
          <p className={styles.rrWarning}>
            <strong>Don’t pay again yet.</strong> Your listing or Rank changes only after payment
            confirmation.
          </p>
          <div className={styles.rrVerifiedActions}>
            <Button
              type="button"
              disabled={refreshing}
              onClick={() => refresh(() => router.refresh())}
            >
              {refreshing ? "Checking…" : "Check again"}
            </Button>
            <ButtonLink href="/">Return to index</ButtonLink>
          </div>
        </>
      )}
    </div>
  );
}
