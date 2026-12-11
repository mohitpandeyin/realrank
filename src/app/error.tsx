"use client";
import { CircleAlert } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import styles from "@/components/ui/SystemState.module.css";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className={styles.state}>
      <CircleAlert size={32} aria-hidden="true" />
      <h1>We couldn’t load this page</h1>
      <p>Please try again. If you were making a payment, check its status before paying again.</p>
      <div className={styles.actions}>
        <Button variant="primary" type="button" onClick={reset}>
          Try again
        </Button>
        <ButtonLink href="/">Back to index</ButtonLink>
      </div>
    </main>
  );
}
