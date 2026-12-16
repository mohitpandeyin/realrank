"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { ChevronDown, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import type { PortfolioItem } from "@/server/db/queries/portfolio";
import {
  allowedPurposes,
  allowedUnits,
  roomConfigurations,
  type PortfolioOptions,
} from "./details";
import { featureProject, requestPhotoUpload, saveProject } from "./actions";
import { ProjectPhotos, type ProjectPhoto } from "./ProjectPhotos";
import styles from "./Portfolio.module.css";

type EditorProps = {
  entityId: string;
  item?: PortfolioItem;
  options: PortfolioOptions;
  publishedItem?: PortfolioItem;
};

export function PortfolioEditor({ entityId, item, options, publishedItem }: EditorProps) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const [featuredSaved, setFeaturedSaved] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => dialog.current?.close();
  const label = publishedItem ? "Edit project" : item ? "Edit draft" : "+ Add project";
  const reviewing = Boolean(publishedItem && item?.revisionOfId && item.submitted);
  function openEditor() {
    setSaved(false);
    setFeaturedSaved(false);
    setOpen(true);
  }
  useEffect(() => {
    if (open && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [open]);
  return (
    <>
      {publishedItem ? (
        <button
          ref={trigger}
          type="button"
          className={styles.itemEdit}
          aria-label={label + ": " + publishedItem.title}
          onClick={openEditor}
        >
          <Pencil size={14} aria-hidden="true" /> Edit
        </button>
      ) : (
        <Button ref={trigger} type="button" onClick={openEditor}>
          {label}
        </Button>
      )}
      {saved && (
        <span role="status">{publishedItem ? "Changes saved as draft." : "Draft saved."}</span>
      )}
      {featuredSaved && <span role="status">Featured position saved.</span>}
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-label={publishedItem ? "Edit project" : item ? "Edit draft" : "Add project"}
        onCancel={(event) => {
          if (dialog.current?.querySelector('form[aria-busy="true"]')) event.preventDefault();
        }}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus();
        }}
      >
        {open && (
          <>
            {reviewing ? (
              <>
                <div className={styles.heading}>
                  <h2>Edit project</h2>
                  <button
                    type="button"
                    className={styles.closeDialog}
                    aria-label="Close portfolio editor"
                    onClick={close}
                  >
                    <X size={19} aria-hidden="true" />
                  </button>
                </div>
                <p className={styles.muted}>
                  Changes are in review. Your approved project remains visible.
                </p>
              </>
            ) : (
              <ProjectForm
                entityId={entityId}
                item={item}
                options={options}
                published={Boolean(publishedItem)}
                publicPhotos={publishedItem?.photoIds}
                cancel={close}
                done={() => {
                  setSaved(true);
                  close();
                }}
              />
            )}
            {publishedItem && (
              <details className={styles.featureDetails}>
                <summary className={styles.disclosure}>
                  Featured position <ChevronDown size={16} aria-hidden="true" />
                </summary>
                <FeaturePosition
                  entityId={entityId}
                  item={publishedItem}
                  done={() => {
                    setFeaturedSaved(true);
                    close();
                  }}
                />
              </details>
            )}
          </>
        )}
      </dialog>
    </>
  );
}

function FeaturePosition({
  entityId,
  item,
  done,
}: {
  entityId: string;
  item: PortfolioItem;
  done: () => void;
}) {
  const [state, action, pending] = useActionState(featureProject.bind(null, entityId, item.id), {});
  const id = "featured-" + item.id;
  useEffect(() => {
    // Moving a keyed grid card can remove a native dialog from the top layer.
    // Complete the edit explicitly and return focus to the relocated trigger.
    if (state.saved) done();
  }, [state.saved, done]);
  return (
    <form action={action} className={styles.featureForm}>
      <Field
        id={id}
        label="Featured on profile"
        help="Show up to three published projects first. This does not affect Realrank Index."
      >
        <select
          key={item.featuredOrder ?? "none"}
          id={id}
          name="position"
          defaultValue={item.featuredOrder ?? ""}
          className={styles.select}
          aria-describedby={id + "-help"}
          disabled={pending}
        >
          <option value="">Not featured</option>
          <option value="1">Position 1</option>
          <option value="2">Position 2</option>
          <option value="3">Position 3</option>
        </select>
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save featured position"}
      </Button>
      {state.error && <small role="alert">{state.error}</small>}
    </form>
  );
}

function ProjectForm({
  entityId,
  item,
  options,
  published,
  publicPhotos,
  cancel,
  done,
}: {
  options: PortfolioOptions;
  entityId: string;
  item?: PortfolioItem;
  published: boolean;
  publicPhotos?: string[];
  cancel: () => void;
  done: () => void;
}) {
  const [initialIds] = useState(() => item?.editorPhotoIds ?? []);
  const [photos, setPhotos] = useState<ProjectPhoto[]>(() => {
    const readable = new Set([...(item?.photoIds ?? []), ...(publicPhotos ?? [])]);
    return initialIds.map((id) => ({
      id,
      src: readable.has(id) ? `/api/portfolio/media/${id}` : undefined,
    }));
  });
  const [editingPhoto, setEditingPhoto] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [state, action, pending] = useActionState(
    async (_previous: { error?: string; saved?: boolean }, data: FormData) => {
      if (editingPhoto) return {};
      const changed =
        photos.length !== initialIds.length ||
        photos.some(({ id }, index) => id !== initialIds[index]);
      if (!changed) return saveProject({}, data);
      const order: string[] = [];
      const uploads: string[] = [];
      try {
        for (const [index, photo] of photos.entries()) {
          if (!photo.file) {
            order.push(photo.id);
            continue;
          }
          setUploadStatus(`Uploading photo ${index + 1} of ${photos.length}…`);
          const upload = await requestPhotoUpload({
            entityId,
            bytes: photo.file.size,
            mime: photo.file.type,
          });
          if ("error" in upload) return { error: upload.error };
          const response = await fetch(upload.url, {
            method: "PUT",
            headers: { "Content-Type": photo.file.type },
            body: photo.file,
            signal: AbortSignal.timeout(25000),
          });
          if (!response.ok)
            return { error: `Photo ${index + 1} couldn’t upload. Try saving again.` };
          order.push(upload.uploadId);
          uploads.push(upload.uploadId);
        }
        setUploadStatus(uploads.length ? "Preparing project photos…" : "");
        return await saveProject({}, data, { previous: initialIds, order, uploads });
      } catch {
        return { error: "The photos couldn’t upload. Try saving again." };
      } finally {
        setUploadStatus("");
      }
    },
    {},
  );
  useEffect(() => {
    if (state.saved) done();
  }, [state.saved, done]);
  const [categoryId, setCategory] = useState(item?.categoryId ?? "");
  const [typeId, setType] = useState(item?.typeId ?? "");
  const [configuration, setConfiguration] = useState(item?.configuration ?? "");
  const [landUseIds, setLandUseIds] = useState(item?.landUseIds ?? []);
  const [purpose, setPurpose] = useState(item?.purpose ?? "");
  const [area, setArea] = useState(item?.area ?? "");
  const [unit, setUnit] = useState(item?.areaUnit ?? "SQ_FT");
  const category = options.categories.find(({ id }) => id === categoryId)?.code;
  const types = options.types.filter(({ categoryId: parent }) => parent === categoryId);
  const selectedType = types.find(({ id }) => id === typeId);
  const prefix = item?.id ?? "new-project";
  return (
    <form
      className={styles.form}
      data-photo-editing={editingPhoto || undefined}
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        if (pending || editingPhoto) return;
        const data = new FormData(event.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <div className={styles.heading}>
        <h2>{published ? "Edit project" : item ? "Edit draft" : "New portfolio item"}</h2>
        <button
          className={styles.closeDialog}
          type="button"
          aria-label="Close portfolio editor"
          onClick={cancel}
          disabled={pending}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      {published && (
        <small className={styles.muted}>
          Your approved project stays visible until changes are reviewed.
        </small>
      )}
      <input type="hidden" name="entityId" value={entityId} />
      <input type="hidden" name="id" value={item?.id ?? ""} />
      <ProjectPhotos
        photos={photos}
        onChange={setPhotos}
        pending={pending}
        onEditing={setEditingPhoto}
      />
      <div className={styles.essentials} hidden={editingPhoto}>
        <Field id={prefix + "-title"} label="Project title">
          <Input
            id={prefix + "-title"}
            name="title"
            defaultValue={item?.title}
            minLength={2}
            maxLength={180}
            required
          />
        </Field>
        <div className={styles.essentialsRow}>
          <Field id={prefix + "-price"} label="Price in ₹">
            <Input
              id={prefix + "-price"}
              name="price"
              inputMode="numeric"
              pattern="[1-9][0-9]{0,11}"
              defaultValue={item?.price ? String(Number(item.price) / 100) : ""}
            />
          </Field>
          <Field id={prefix + "-city"} label="City">
            <select
              className={styles.select}
              id={prefix + "-city"}
              name="cityId"
              defaultValue={item?.cityId ?? ""}
            >
              <option value="">Choose later</option>
              {options.cities.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field id={prefix + "-location"} label="Locality">
          <Input
            id={prefix + "-location"}
            name="locality"
            defaultValue={item?.locality ?? ""}
            maxLength={160}
          />
        </Field>
        <Field id={prefix + "-description"} label="Description">
          <Textarea
            id={prefix + "-description"}
            name="description"
            defaultValue={item?.description ?? ""}
            maxLength={2000}
            rows={3}
          />
        </Field>
      </div>
      <details className={styles.details} hidden={editingPhoto}>
        <summary className={styles.disclosure}>
          Add more details <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <div className={styles.form}>
          <Field id={prefix + "-category"} label="Property category">
            <select
              className={styles.select}
              id={prefix + "-category"}
              name="categoryId"
              value={categoryId}
              onChange={(event) => {
                const next = options.categories.find(({ id }) => id === event.target.value);
                setCategory(event.target.value);
                setType("");
                setConfiguration("");
                setLandUseIds([]);
                if (!allowedPurposes(next?.code).some(({ value }) => value === purpose))
                  setPurpose("");
                if (!allowedUnits(next?.code).some(({ value }) => value === unit)) {
                  setArea("");
                  setUnit("SQ_FT");
                }
              }}
            >
              <option value="">Choose later</option>
              {options.categories.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
          {types.length ? (
            <Field id={prefix + "-type"} label="Property type">
              <select
                className={styles.select}
                id={prefix + "-type"}
                name="typeId"
                value={typeId}
                onChange={(event) => {
                  setType(event.target.value);
                  setConfiguration("");
                  setLandUseIds([]);
                }}
              >
                <option value="">Choose later</option>
                {types.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <input type="hidden" name="typeId" value="" />
          )}
          {category === "RESIDENTIAL" && selectedType?.supportsConfiguration ? (
            <Field id={prefix + "-rooms"} label="Room configuration">
              <select
                className={styles.select}
                id={prefix + "-rooms"}
                name="configuration"
                value={configuration}
                onChange={(event) => setConfiguration(event.target.value)}
              >
                <option value="">Choose later</option>
                {roomConfigurations.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <input type="hidden" name="configuration" value="" />
          )}
          {category === "LAND_PLOT" && selectedType?.code === "PLOT" && (
            <fieldset className={styles.purpose}>
              <legend>Plot use (choose all that apply)</legend>
              <div>
                {options.landUses.map(({ id, name }) => (
                  <label key={id}>
                    <input
                      type="checkbox"
                      name="landUseIds"
                      value={id}
                      checked={landUseIds.includes(id)}
                      onChange={(event) =>
                        setLandUseIds(
                          event.target.checked
                            ? [...landUseIds, id]
                            : landUseIds.filter((value) => value !== id),
                        )
                      }
                    />
                    {name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <fieldset className={styles.purpose}>
            <legend>Listing purpose</legend>
            <div>
              {[{ value: "", label: "Choose later" }, ...allowedPurposes(category)].map(
                (option) => (
                  <label key={option.value}>
                    <input
                      type="radio"
                      name="purpose"
                      value={option.value}
                      checked={purpose === option.value}
                      onChange={() => setPurpose(option.value)}
                    />
                    {option.label}
                  </label>
                ),
              )}
            </div>
          </fieldset>
          <div className={styles.area}>
            <Field id={prefix + "-area"} label="Area">
              <Input
                id={prefix + "-area"}
                name="area"
                inputMode="decimal"
                value={area}
                onChange={(event) => setArea(event.target.value)}
              />
            </Field>
            <Field id={prefix + "-unit"} label="Unit">
              <select
                className={styles.select}
                id={prefix + "-unit"}
                name="areaUnit"
                value={unit}
                onChange={(event) => setUnit(event.target.value)}
              >
                {allowedUnits(category).map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>
      </details>
      {uploadStatus && <p role="status">{uploadStatus}</p>}
      {state.error && <p role="alert">{state.error}</p>}
      <div className={styles.actions} hidden={editingPhoto}>
        <Button variant="primary" type="submit" disabled={pending || editingPhoto}>
          {pending ? "Saving…" : published ? "Save changes as draft" : "Save draft"}
        </Button>
      </div>
    </form>
  );
}
