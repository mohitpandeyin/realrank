"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Image as ImageIcon } from "lucide-react";
import { ProfilePhotoCrop } from "@/features/profile/ProfilePhotoCrop";
import { maxPhotoBytes, maxPhotos, photoTypes } from "./photo-limits";
import styles from "./Portfolio.module.css";

export type ProjectPhoto = { id: string; src?: string; file?: File };

export function ProjectPhotos({
  photos,
  onChange,
  pending,
  onEditing,
}: {
  photos: ProjectPhoto[];
  onChange: (photos: ProjectPhoto[]) => void;
  pending: boolean;
  onEditing: (editing: boolean) => void;
}) {
  const controlsId = useId();
  const add = useRef<HTMLButtonElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const photoHeading = useRef<HTMLHeadingElement>(null);
  const replacement = useRef<number>(null);
  const objectUrls = useRef(new Set<string>());
  const [selectedId, setSelectedId] = useState<string>();
  const selected = photos.findIndex(({ id }) => id === selectedId);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [edit, setEdit] = useState<{ index: number; file: File }>();
  const locked = pending || loading || !!edit;

  useEffect(() => {
    const urls = objectUrls.current;
    return () => {
      for (const url of urls) URL.revokeObjectURL(url);
    };
  }, []);

  function makePhoto(file: File): ProjectPhoto {
    const src = URL.createObjectURL(file);
    objectUrls.current.add(src);
    return { id: crypto.randomUUID(), src, file };
  }

  function release(photo: ProjectPhoto) {
    if (photo.src && objectUrls.current.delete(photo.src)) URL.revokeObjectURL(photo.src);
  }

  function openPicker(index: number | null) {
    replacement.current = index;
    if (picker.current) {
      picker.current.multiple = index === null;
      picker.current.click();
    }
  }

  function selectFiles(files: File[]) {
    if (!files.length) return;
    const index = replacement.current;
    const invalid: string[] = [];
    const valid = files.filter((file) => {
      if (file.size && file.size <= maxPhotoBytes && photoTypes.some((type) => type === file.type))
        return true;
      invalid.push(file.name);
      return false;
    });
    const slots = index === null ? maxPhotos - photos.length : 1;
    setError(
      [
        invalid.length ? `Use JPEG, PNG or WebP up to 5 MB for ${invalid.join(", ")}.` : "",
        valid.length > slots ? "A project can have up to 10 photos." : "",
      ]
        .filter(Boolean)
        .join(" "),
    );
    const next = valid.slice(0, slots).map(makePhoto);
    if (!next.length) return;
    if (index === null) onChange([...photos, ...next]);
    else replace(index, next[0]);
  }

  function replace(index: number, photo: ProjectPhoto) {
    release(photos[index]);
    setSelectedId(photo.id);
    onChange(photos.map((current, position) => (position === index ? photo : current)));
  }

  function move(index: number, shift: number) {
    const next = [...photos];
    const other = index + shift;
    [next[index], next[other]] = [next[other], next[index]];
    onChange(next);
  }

  async function openEditor(index: number) {
    setError("");
    setLoading(true);
    onEditing(true);
    try {
      const photo = photos[index];
      let file = photo.file;
      if (!file) {
        const response = await fetch(`/api/portfolio/media/${photo.id}?edit=1`);
        if (!response.ok) throw new Error("Photo unavailable");
        const blob = await response.blob();
        file = new File([blob], "project-photo.webp", { type: blob.type });
      }
      setEdit({ index, file });
    } catch {
      setError("Couldn’t open this photo. You can replace it with a new file.");
      onEditing(false);
    } finally {
      setLoading(false);
    }
  }

  function closeEditor() {
    setEdit(undefined);
    onEditing(false);
    photoHeading.current?.focus();
  }

  return (
    <section className={styles.photoManager} aria-label="Project photos">
      <div className={styles.photoHeading}>
        <h3 ref={photoHeading} tabIndex={-1}>
          Photos
        </h3>
        <small>{photos.length ? `${photos.length} of ${maxPhotos}` : "Optional"}</small>
      </div>
      <input
        hidden
        ref={picker}
        type="file"
        aria-label="Project photo files"
        multiple
        accept={photoTypes.join(",")}
        disabled={locked}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          selectFiles(files);
        }}
      />
      {error && (
        <p className={styles.photoError} role="alert">
          {error}
        </p>
      )}
      {loading && <small role="status">Opening photo…</small>}
      {edit ? (
        <ProfilePhotoCrop
          project
          file={edit.file}
          onCancel={closeEditor}
          onApply={(file) => {
            replace(edit.index, makePhoto(file));
            closeEditor();
          }}
        />
      ) : (
        <>
          <ol className={styles.photoList} data-empty={!photos.length}>
            {photos.map((photo, index) => (
              <li key={photo.id}>
                <button
                  type="button"
                  className={styles.photoTile}
                  aria-label={`Photo ${index + 1}${index === 0 ? ", cover" : ""}`}
                  aria-expanded={selected === index}
                  aria-controls={selected === index ? controlsId : undefined}
                  disabled={locked}
                  onClick={() => setSelectedId(selected === index ? undefined : photo.id)}
                >
                  {photo.src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={photo.src} alt="" />
                  ) : (
                    <ImageIcon size={22} aria-hidden="true" />
                  )}
                  {index === 0 && <span aria-hidden="true">Cover</span>}
                </button>
              </li>
            ))}
            {photos.length < maxPhotos && (
              <li>
                <button
                  ref={add}
                  className={styles.addPhotoTile}
                  type="button"
                  disabled={locked}
                  onClick={() => openPicker(null)}
                >
                  <ImagePlus size={22} aria-hidden="true" />
                  <strong>Add photos</strong>
                  {!photos.length && <small>Up to 10 images · 5 MB each</small>}
                </button>
              </li>
            )}
          </ol>
          {selected >= 0 && (
            <div
              id={controlsId}
              className={styles.photoControls}
              role="group"
              aria-label="Selected photo actions"
            >
              <small>
                Photo {selected + 1}
                {selected === 0 ? " · Cover" : ""}
              </small>
              <div className={styles.photoActions}>
                <button
                  type="button"
                  disabled={locked || selected === 0}
                  onClick={() => move(selected, -1)}
                  aria-label="Move earlier"
                  title="Move earlier"
                >
                  <ArrowLeft size={17} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={locked || selected === photos.length - 1}
                  onClick={() => move(selected, 1)}
                  aria-label="Move later"
                  title="Move later"
                >
                  <ArrowRight size={17} aria-hidden="true" />
                </button>
                {photos[selected].src && (
                  <button type="button" disabled={locked} onClick={() => void openEditor(selected)}>
                    Edit
                  </button>
                )}
                <button type="button" disabled={locked} onClick={() => openPicker(selected)}>
                  Replace
                </button>
                <button
                  type="button"
                  className={styles.removePhoto}
                  disabled={locked}
                  onClick={() => {
                    release(photos[selected]);
                    onChange(photos.filter((_, index) => index !== selected));
                    setSelectedId(undefined);
                    (add.current ?? photoHeading.current)?.focus();
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
