"use client";

import { useState, type ChangeEvent } from "react";
import { attachPhoto, requestPhotoUpload } from "./actions";
import { maxPhotoBytes, maxPhotos, photoTypes } from "./photo-limits";
import { SubmitProject } from "./SubmitProject";
import styles from "./Portfolio.module.css";

export function ProjectPhotos({
  itemId,
  count,
  revision,
}: {
  itemId: string;
  count: number;
  revision?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState("");
  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!files.length) return;
    setBusy(true);
    setResult("Uploading photos…");
    let saved = 0;
    let message = "";
    try {
      for (const file of files.slice(0, Math.max(0, maxPhotos - count))) {
        if (
          !file.size ||
          file.size > maxPhotoBytes ||
          !photoTypes.some((type) => type === file.type)
        ) {
          message = "Use JPEG, PNG or WebP photos up to 5 MB.";
          continue;
        }
        try {
          const prepared = await requestPhotoUpload({ itemId, bytes: file.size, mime: file.type });
          if ("error" in prepared) {
            message = prepared.error ?? "Couldn’t prepare this photo for upload.";
            continue;
          }
          const response = await fetch(prepared.url, {
            method: "PUT",
            headers: { "Content-Type": file.type },
            body: file,
          });
          if (!response.ok) throw new Error("Upload failed");
          const attached = await attachPhoto(itemId, prepared.uploadId);
          if (attached.error) message = attached.error;
          else saved++;
        } catch {
          message = "An upload failed. Select that photo again to retry.";
        }
      }
    } finally {
      const summary = saved ? `${saved} ${saved === 1 ? "photo" : "photos"} added.` : "";
      const skipped = files.length > maxPhotos - count ? "A project can have up to 10 photos." : "";
      setResult([summary, message, skipped].filter(Boolean).join(" "));
      setBusy(false);
    }
  }

  return (
    <div className={styles.upload} aria-busy={busy}>
      <label htmlFor={`photos-${itemId}`}>Add photos</label>
      <input
        id={`photos-${itemId}`}
        type="file"
        accept={photoTypes.join(",")}
        multiple
        disabled={busy || count >= maxPhotos}
        onChange={upload}
      />
      <small>
        {count} of {maxPhotos} photos{revision ? " (including existing photos)" : ""}
      </small>
      <small role="status">{result}</small>
      <SubmitProject id={itemId} disabled={busy} revision={revision} />
    </div>
  );
}
