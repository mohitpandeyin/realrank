"use client";

import { useCallback, useId, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { ListingEntryForm } from "./ListingEntryForm.client";
import styles from "./CityOpening.module.css";

export function CityOpening() {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const close = useCallback(() => dialog.current?.close(), []);

  return (
    <>
      <Button type="button" onClick={() => dialog.current?.showModal()}>
        Add a city
      </Button>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby={title}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            close();
          }
        }}
      >
        <div className={styles.heading}>
          <h2 id={title}>List in your city</h2>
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
    </>
  );
}
