"use client";

import Image from "next/image";
import { useActionState } from "react";

import { Button } from "@/components/ui/Button";
import { Field, Textarea } from "@/components/ui/Field";
import styles from "@/features/support/Support.module.css";

import { reviewProject } from "./actions";
import reviewStyles from "./Review.module.css";

export function ReviewForm({
  id,
  submitted,
  photos,
  revision,
}: {
  id: string;
  submitted: string;
  photos: string[];
  revision?: boolean;
}) {
  const [state, submit, pending] = useActionState(reviewProject.bind(null, id, submitted), {});
  return (
    <form className={styles.form} action={submit}>
      {photos.length > 0 && (
        <fieldset className={reviewStyles.photos}>
          <legend>{revision ? "New photos to publish" : "Photos to publish"}</legend>
          <div className={reviewStyles.grid}>
            {photos.map((id, index) => (
              <label key={id}>
                <Image
                  unoptimized
                  width={240}
                  height={180}
                  src={`/api/admin/review/photo/${id}`}
                  alt={`Submitted photo ${index + 1}`}
                />
                <span>
                  <input type="checkbox" name="photos" value={id} defaultChecked /> Publish photo{" "}
                  {index + 1}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <Field
        id="rr-review-reason"
        label="Review reason"
        help="Required for returns. The owner will see the reason."
      >
        <Textarea
          id="rr-review-reason"
          name="reason"
          rows={3}
          maxLength={500}
          aria-describedby="rr-review-reason-help"
        />
      </Field>
      {state.error && <p role="alert">{state.error}</p>}
      <div className={styles.jump}>
        <Button type="submit" variant="outline" name="decision" value="RETURN" disabled={pending}>
          Return to owner
        </Button>
        <Button type="submit" variant="primary" name="decision" value="APPROVE" disabled={pending}>
          {revision ? "Approve changes" : "Approve and publish"}
        </Button>
      </div>
    </form>
  );
}
