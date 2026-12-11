"use client";

import { useActionState, useRef, useState, useEffect } from "react";
import { Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { socialNames, socialPlatforms, type SocialLink } from "./social-links";
import { updateSocialLink } from "./social-actions";
import styles from "./Profile.module.css";

export function SocialLinks({ links, entityId }: { links: SocialLink[]; entityId?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, setEditing] = useState<SocialLink | null | undefined>(undefined);
  function open(link: SocialLink | null) {
    setEditing(link);
  }
  useEffect(() => {
    if (editing !== undefined && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [editing]);
  if (!links.length && !entityId) return null;
  return (
    <div className={styles.rrSocialLinks} aria-label="Social links">
      {links.map((link) => {
        const mark =
          (
            {
              INSTAGRAM: "IG",
              FACEBOOK: "FB",
              YOUTUBE: "YT",
              LINKEDIN: "in",
              WEBSITE: "↗",
            } as Record<string, string>
          )[link.platform] ?? "↗";
        return (
          <span className={styles.rrSocialLink} key={link.id}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${mark} ${link.label}, ${socialNames[link.platform]}`}
            >
              <span aria-hidden="true" className={styles.rrSocialMark}>
                {mark}
              </span>{" "}
              {link.label}
            </a>
            {entityId && (
              <button type="button" onClick={() => open(link)} aria-label={"Edit " + link.label}>
                <Pencil size={14} aria-hidden="true" />
              </button>
            )}
          </span>
        );
      })}
      {entityId && links.length < 5 && (
        <Button type="button" onClick={() => open(null)}>
          <Plus size={14} aria-hidden="true" /> Add
        </Button>
      )}
      {entityId && (
        <dialog
          ref={dialog}
          className={styles.rrDialog}
          aria-labelledby="rr-social-title"
          onClose={() => setEditing(undefined)}
        >
          {editing !== undefined && (
            <SocialForm
              entityId={entityId}
              link={editing}
              dismiss={() => dialog.current?.close()}
            />
          )}
        </dialog>
      )}
    </div>
  );
}
function SocialForm({
  entityId,
  link,
  dismiss,
}: {
  entityId: string;
  link: SocialLink | null;
  dismiss: () => void;
}) {
  const [state, action, pending] = useActionState(
    updateSocialLink.bind(null, entityId, link?.id ?? null),
    {},
  );
  useEffect(() => {
    if (state.saved) dismiss();
  }, [state.saved, dismiss]);
  return (
    <form action={action} className={styles.rrEditForm}>
      <h2 id="rr-social-title">{link ? "Edit link" : "Add social link"}</h2>
      <Field id="social-platform" label="Platform">
        <Select id="social-platform" name="platform" defaultValue={link?.platform ?? "INSTAGRAM"}>
          {socialPlatforms.map((platform) => (
            <option key={platform} value={platform}>
              {socialNames[platform]}
            </option>
          ))}
        </Select>
      </Field>
      <Field id="social-label" label="Display name">
        <Input
          id="social-label"
          name="label"
          required
          maxLength={80}
          defaultValue={link?.label ?? ""}
          placeholder="@yourhandle"
        />
      </Field>
      <Field id="social-url" label="Link">
        <Input
          id="social-url"
          name="url"
          type="url"
          required
          maxLength={2048}
          defaultValue={link?.url ?? ""}
          placeholder="https://instagram.com/yourhandle"
        />
      </Field>
      {state.error && <p role="alert">{state.error}</p>}
      <div className={styles.rrActions}>
        {link && (
          <Button type="submit" name="decision" value="REMOVE" formNoValidate disabled={pending}>
            Remove
          </Button>
        )}
        <Button type="button" onClick={dismiss} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" name="decision" value="SAVE" variant="primary" disabled={pending}>
          Save
        </Button>
      </div>
    </form>
  );
}
