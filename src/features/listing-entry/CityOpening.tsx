"use client";

import { useCallback, useId, type RefObject } from "react";
import { Button } from "@/components/ui/Button";
import { ListingEntryForm } from "./ListingEntryForm.client";
import styles from "./CityOpening.module.css";

export function CityOpening({
  dialog,
  onClose,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  onClose: () => void;
}) {
  const title = useId();
  const close = useCallback(() => dialog.current?.close(), [dialog]);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={title}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          close();
        }
      }}
    >
      <div className={styles.heading}>
        <div>
          <span className={styles.kicker}>Open a new city</span>
          <h2 id={title}>Add your city to Realrank</h2>
        </div>
        <Button type="button" onClick={close} aria-label="Close city chooser">
          ×
        </Button>
      </div>
      <p>
        Choose your city and add your entity. A new city index opens after payment confirmation.
      </p>
      <ListingEntryForm
        citySlug={null}
        beforeCheckout={close}
        firstPlaceAmountRupees="10"
        initialAmountRupees="10"
      />
    </dialog>
  );
}
