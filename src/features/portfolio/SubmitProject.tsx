"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { submitProject } from "./actions";

export function SubmitProject({ id, disabled }: { id: string; disabled: boolean }) {
  const [state, submit, pending] = useActionState(submitProject, {});
  return (
    <form action={submit}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" disabled={pending || disabled}>
        {pending ? "Submitting…" : "Submit for review"}
      </Button>
      {state.error && <p role="alert">{state.error}</p>}
    </form>
  );
}
