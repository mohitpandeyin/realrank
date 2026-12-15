"use client";

import { ArrowRight, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";

import { useRazorpayCheckout } from "@/features/payments/useRazorpayCheckout";
import { CityPicker } from "./CityPicker";
import { startListingCheckout } from "./actions";
import { formatRankAmount, stepRankAmount } from "./amount";
import styles from "./ListingEntryForm.module.css";
import { initialListingEntryState } from "./types";

type ListingEntryFormProps = Readonly<{
  citySlug: string | null;
  beforeCheckout?: () => void;
  initialAmountRupees: string;
  firstPlaceAmountRupees: string;
}>;

function FieldErrors({ id, errors }: { id: string; errors?: readonly string[] }) {
  if (!errors?.length) return null;
  return (
    <span id={id} className={styles.rrFieldError}>
      {errors[0]}
    </span>
  );
}

export function ListingEntryForm({
  citySlug,
  initialAmountRupees,
  firstPlaceAmountRupees,
  beforeCheckout,
}: ListingEntryFormProps) {
  const amountId = useId();
  const form = useRef<HTMLFormElement>(null);
  const [chosenCity, setChosenCity] = useState("");
  const checkoutAction = startListingCheckout.bind(null, citySlug);
  const [state, formAction, pending] = useActionState(checkoutAction, initialListingEntryState);
  const [entityName, setEntityName] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [rankAmount, setRankAmount] = useState(initialAmountRupees);

  useEffect(() => {
    if (state.status === "error" && state.fieldErrors) {
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [state]);

  const checkoutMessage = useRazorpayCheckout(
    state.checkout,
    `Rank Amount for ${entityName}`,
    `+91${contactNumber}`,
    beforeCheckout,
  );

  return (
    <form
      ref={form}
      className={`${styles.rrEntry} ${citySlug === null ? styles.rrCityForm : ""}`}
      id={citySlug ? "rr-entry-form" : undefined}
      action={formAction}
      noValidate
    >
      {citySlug === null && <CityPicker value={chosenCity} onSelect={setChosenCity} />}
      <div
        className={
          citySlug ? styles.rrEntryGrid : `${styles.rrEntryGrid} ${styles.rrEntryGridCompact}`
        }
      >
        <label className={styles.rrFieldGroup}>
          <span className={styles.rrSrOnly} id={amountId + "-entity-label"}>
            Entity name
          </span>
          <input
            className={styles.rrField}
            name="entityName"
            aria-labelledby={amountId + "-entity-label"}
            aria-describedby={
              state.fieldErrors?.entityName?.length ? amountId + "-entity-error" : undefined
            }
            value={entityName}
            onChange={(event) => setEntityName(event.target.value)}
            autoComplete="organization"
            placeholder="Entity Name"
            minLength={2}
            maxLength={160}
            required
            aria-invalid={Boolean(state.fieldErrors?.entityName)}
          />
          <FieldErrors id={amountId + "-entity-error"} errors={state.fieldErrors?.entityName} />
        </label>

        <label className={styles.rrFieldGroup}>
          <span className={styles.rrSrOnly} id={amountId + "-contact-label"}>
            Contact or WhatsApp number
          </span>
          <input
            className={styles.rrField}
            name="contactNumber"
            aria-labelledby={amountId + "-contact-label"}
            aria-describedby={
              state.fieldErrors?.contactNumber?.length ? amountId + "-contact-error" : undefined
            }
            value={contactNumber}
            onChange={(event) => setContactNumber(event.target.value)}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="Contact or WhatsApp Number"
            pattern="[6-9][0-9]{9}"
            minLength={10}
            maxLength={10}
            required
            aria-invalid={Boolean(state.fieldErrors?.contactNumber)}
          />
          <FieldErrors id={amountId + "-contact-error"} errors={state.fieldErrors?.contactNumber} />
        </label>

        <div className={`${styles.rrFieldGroup} ${styles.rrAmountGroup}`}>
          <label className={styles.rrSrOnly} htmlFor={amountId}>
            Rank Amount, minimum 10 rupees
          </label>
          {citySlug !== null && (
            <button
              className={styles.rrClaimFirst}
              type="button"
              onClick={() => setRankAmount(firstPlaceAmountRupees)}
              aria-label={`${formatRankAmount(firstPlaceAmountRupees)} to claim rank #1`}
            >
              <svg className={styles.rrClaimArrow} viewBox="0 0 34 24" aria-hidden="true">
                <path d="M31 2C20 3 12 8 7 19M7 19l1-7M7 19l7-3" />
              </svg>
              <span>
                <strong>{formatRankAmount(firstPlaceAmountRupees)}</strong> to claim rank #1
              </span>
            </button>
          )}
          <div className={styles.rrAmountControls}>
            <button
              type="button"
              onClick={() => setRankAmount((amount) => stepRankAmount(amount, "decrease"))}
              aria-label="Move to the previous 10-rupee amount"
            >
              <Minus aria-hidden="true" size={17} />
            </button>
            <div className={styles.rrAmountValue}>
              <span aria-hidden="true">₹</span>
              <input
                id={amountId}
                name="rankAmount"
                type="number"
                inputMode="numeric"
                min="10"
                max="999999999"
                step="1"
                value={rankAmount}
                onChange={(event) => setRankAmount(event.target.value)}
                required
                aria-describedby={`${amountId}-help${state.fieldErrors?.rankAmount?.length ? ` ${amountId}-amount-error` : ""}`}
                aria-invalid={Boolean(state.fieldErrors?.rankAmount)}
              />
            </div>
            <button
              type="button"
              onClick={() => setRankAmount((amount) => stepRankAmount(amount, "increase"))}
              aria-label="Move to the next 10-rupee amount"
            >
              <Plus aria-hidden="true" size={17} />
            </button>
          </div>
          <span className={styles.rrSrOnly} id={`${amountId}-help`}>
            Enter any whole-rupee amount of at least 10 rupees. Minus and plus move to the previous
            or next 10-rupee amount.
          </span>
          <FieldErrors id={amountId + "-amount-error"} errors={state.fieldErrors?.rankAmount} />
        </div>

        <button
          className={styles.rrSubmit}
          type="submit"
          disabled={pending || (citySlug === null && !chosenCity)}
        >
          {pending ? "Opening secure payment…" : citySlug ? "List your Entity" : "Add your Entity"}
          <ArrowRight aria-hidden="true" size={19} />
        </button>
      </div>

      <div className={styles.rrEntryFooter}>
        <p>
          By continuing, you agree to the <Link href="/terms">Terms</Link>,{" "}
          <Link href="/privacy">Privacy Policy</Link> and transparent{" "}
          <Link href="/ranking-policy">Ranking Policy</Link>.
        </p>
        <div className={styles.rrFormStatus} aria-live="polite" aria-atomic="true">
          {checkoutMessage ? (
            <p className={styles.rrQuoteSuccess}>{checkoutMessage}</p>
          ) : state.status === "error" && state.message ? (
            <p className={styles.rrFormError}>{state.message}</p>
          ) : null}
        </div>
      </div>
    </form>
  );
}
