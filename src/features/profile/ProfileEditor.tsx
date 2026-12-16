"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { ProfileAvatar } from "./ProfileAvatar";
import {
  maxProfilePhotoSourceBytes,
  maxProfilePhotoSourceMB,
  profilePhotoTypes,
  profilePhotoUrl,
} from "./photo";
import { ProfilePhotoCrop } from "./ProfilePhotoCrop";
import { saveProfile } from "./actions";
import styles from "./Profile.module.css";

type EditorProps = {
  profile: {
    id: string;
    name: string;
    description: string | null;
    logo_object_key: string | null;
    category_ids: string[];
  };
  options: { id: string; name: string }[];
};

export function ProfileEditor(props: EditorProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  function open() {
    setEditing(true);
    setSaved(false);
  }

  useEffect(() => {
    if (editing && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [editing]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (new URLSearchParams(window.location.search).get("open") === "profile") {
        const url = new URL(window.location.href);
        url.searchParams.delete("open");
        window.history.replaceState(null, "", url);
        open();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <>
      <Button ref={trigger} type="button" onClick={open}>
        Edit profile
      </Button>
      {saved && <span role="status">Profile saved.</span>}
      <dialog
        ref={dialog}
        className={styles.rrDialog}
        aria-labelledby="rr-edit-profile-title"
        onClose={() => {
          setEditing(false);
          trigger.current?.focus();
        }}
      >
        {editing && (
          <EditForm
            {...props}
            dismiss={() => dialog.current?.close()}
            complete={() => {
              setSaved(true);
              dialog.current?.close();
            }}
          />
        )}
      </dialog>
    </>
  );
}

function EditForm({
  profile,
  options,
  dismiss,
  complete,
}: EditorProps & { dismiss: () => void; complete: () => void }) {
  const [photo, setPhoto] = useState<{ file: File; url: string }>();
  const picker = useRef<HTMLInputElement>(null);
  const choosePhoto = useRef<HTMLButtonElement>(null);
  const [cropSource, setCropSource] = useState<File>();
  const [removePhoto, setRemovePhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const savedPhoto = profilePhotoUrl(profile.id, profile.logo_object_key);
  const [result, action, pending] = useActionState(
    async (state: Awaited<ReturnType<typeof saveProfile>>, data: FormData) => {
      if (photo) data.set("photo", photo.file);
      if (removePhoto) data.set("removePhoto", "yes");
      return saveProfile(state, data);
    },
    {},
  );

  useEffect(() => {
    if (photo) return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  const [name, setName] = useState(profile.name);
  const [description, setDescription] = useState(profile.description ?? "");
  const [selected, setSelected] = useState(profile.category_ids);

  useEffect(() => {
    if (result.saved) complete();
  }, [result.saved, complete]);

  return (
    <form
      action={action}
      className={styles.rrEditForm}
      aria-busy={pending}
      onSubmit={(event) => {
        if (cropSource) event.preventDefault();
      }}
    >
      <div className={styles.rrDialogHead}>
        <h2 id="rr-edit-profile-title">Edit profile</h2>
        <button
          type="button"
          aria-label="Close edit profile"
          className={styles.rrClose}
          onClick={dismiss}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      <input type="hidden" name="id" value={profile.id} />
      <div className={styles.rrPhotoEdit}>
        <ProfileAvatar name={name} src={photo ? photo.url : removePhoto ? undefined : savedPhoto} />
        <div className={styles.rrPhotoFields}>
          <strong>Profile photo</strong>
          <p id="rr-edit-photo-help">JPEG, PNG or WebP up to {maxProfilePhotoSourceMB} MB.</p>
          <input
            ref={picker}
            hidden
            type="file"
            aria-label="Profile photo file"
            accept={profilePhotoTypes.join(",")}
            disabled={pending || !!cropSource}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (!file) return;
              if (
                !file.size ||
                file.size > maxProfilePhotoSourceBytes ||
                (file.type && !profilePhotoTypes.includes(file.type))
              ) {
                setPhotoError(
                  `Choose a JPEG, PNG or WebP image up to ${maxProfilePhotoSourceMB} MB.`,
                );
                return;
              }
              setPhotoError("");
              setCropSource(file);
            }}
          />
          <Button
            ref={choosePhoto}
            type="button"
            aria-describedby="rr-edit-photo-help"
            disabled={pending}
            aria-disabled={!!cropSource || undefined}
            onClick={() => picker.current?.click()}
          >
            <Camera size={16} aria-hidden="true" />{" "}
            {photo || (savedPhoto && !removePhoto) ? "Change photo" : "Choose photo"}
          </Button>
          {photo && (
            <small role="status" className={styles.rrPhotoStatus}>
              Photo ready to save
            </small>
          )}
          {(photo || savedPhoto) && (
            <button
              type="button"
              className={styles.rrPhotoAction}
              disabled={pending || !!cropSource}
              onClick={() => {
                setPhotoError("");
                if (photo) setPhoto(undefined);
                else setRemovePhoto(!removePhoto);
              }}
            >
              {photo
                ? "Discard selected photo"
                : removePhoto
                  ? "Keep current photo"
                  : "Remove photo"}
            </button>
          )}
          {photoError && (
            <p role="alert" className={styles.rrError}>
              {photoError}
            </p>
          )}
        </div>
      </div>
      {cropSource && (
        <ProfilePhotoCrop
          file={cropSource}
          onApply={(file) => {
            setPhoto({ file, url: URL.createObjectURL(file) });
            setRemovePhoto(false);
            setCropSource(undefined);
            choosePhoto.current?.focus();
          }}
          onCancel={() => {
            setCropSource(undefined);
            choosePhoto.current?.focus();
          }}
        />
      )}
      <Field id="rr-edit-name" label="Business name">
        <Input
          id="rr-edit-name"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          minLength={2}
          maxLength={160}
        />
      </Field>
      <Field id="rr-edit-description" label="Description" help="Optional. Up to 240 characters.">
        <Textarea
          id="rr-edit-description"
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={240}
          rows={3}
          aria-describedby="rr-edit-description-help"
        />
      </Field>
      <fieldset className={styles.rrChoices} aria-describedby="rr-category-count">
        <legend>Categories</legend>
        <p id="rr-category-count" aria-live="polite">
          Choose 1–3 · {selected.length} of 3 selected
        </p>
        <div className={styles.rrChoiceGrid}>
          {options.map(({ id, name: label }) => {
            const checked = selected.includes(id);
            return (
              <label key={id}>
                <input
                  type="checkbox"
                  name="categories"
                  value={id}
                  checked={checked}
                  disabled={!checked && selected.length >= 3}
                  onChange={() =>
                    setSelected((current) =>
                      checked ? current.filter((value) => value !== id) : [...current, id],
                    )
                  }
                />
                {label}
              </label>
            );
          })}
        </div>
      </fieldset>
      {result.error && (
        <p role="alert" className={styles.rrError}>
          {result.error}
        </p>
      )}
      <div className={styles.rrActions}>
        <Button type="button" onClick={dismiss} disabled={pending}>
          Cancel
        </Button>
        <Button
          variant="primary"
          type="submit"
          disabled={pending || !!cropSource || !selected.length}
        >
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
