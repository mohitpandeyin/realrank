"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { submitProject } from "./actions";

export function SubmitProject({
  id,
  disabled,
  revision,
}: {
  id: string;
  disabled: boolean;
  revision?: boolean;
}) {
  const [state, submit, pending] = useActionState(submitProject, {});
  return (
    <form action={submit}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" disabled={pending || disabled}>
        {pending ? "Submitting…" : revision ? "Submit changes for review" : "Submit for review"}
      </Button>
      {state.error && <p role="alert">{state.error}</p>}
    </form>
  );
}
