"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import type { PortfolioItem } from "@/server/db/queries/portfolio";
import {
  allowedPurposes,
  allowedUnits,
  roomConfigurations,
  type PortfolioOptions,
} from "./details";
import { saveProject } from "./actions";
import styles from "./Portfolio.module.css";

type EditorProps = { entityId: string; item?: PortfolioItem; options: PortfolioOptions };

export function PortfolioEditor({ entityId, item, options }: EditorProps) {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => dialog.current?.close();
  useEffect(() => {
    if (open && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [open]);
  return (
    <>
      <Button
        ref={trigger}
        type="button"
        onClick={() => {
          setSaved(false);
          setOpen(true);
        }}
      >
        {item ? "Edit draft" : "+ Add project"}
      </Button>
      {saved && <span role="status">Draft saved.</span>}
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-label={item ? "Edit draft" : "Add project"}
        onClose={() => {
          setOpen(false);
          trigger.current?.focus();
        }}
      >
        {open && (
          <ProjectForm
            entityId={entityId}
            item={item}
            options={options}
            cancel={close}
            done={() => {
              setSaved(true);
              close();
            }}
          />
        )}
      </dialog>
    </>
  );
}

function ProjectForm({
  entityId,
  item,
  options,
  cancel,
  done,
}: {
  options: PortfolioOptions;
  entityId: string;
  item?: PortfolioItem;
  cancel: () => void;
  done: () => void;
}) {
  const [state, action, pending] = useActionState(saveProject, {});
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
    <form action={action} className={styles.form} aria-busy={pending}>
      <div className={styles.heading}>
        <h2>{item ? "Edit draft" : "New portfolio item"}</h2>
        <button
          className={styles.closeDialog}
          type="button"
          aria-label="Close portfolio editor"
          onClick={cancel}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <input type="hidden" name="entityId" value={entityId} />
      <input type="hidden" name="id" value={item?.id ?? ""} />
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
      <Field id={prefix + "-description"} label="Description">
        <Textarea
          id={prefix + "-description"}
          name="description"
          defaultValue={item?.description ?? ""}
          maxLength={2000}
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
      <Field id={prefix + "-location"} label="Locality">
        <Input
          id={prefix + "-location"}
          name="locality"
          defaultValue={item?.locality ?? ""}
          maxLength={160}
        />
      </Field>
      <Field id={prefix + "-price"} label="Price in ₹">
        <Input
          id={prefix + "-price"}
          name="price"
          inputMode="numeric"
          pattern="[1-9][0-9]{0,11}"
          defaultValue={item?.price ? String(Number(item.price) / 100) : ""}
        />
      </Field>
      <details className={styles.details}>
        <summary>Add more details</summary>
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
      {state.error && <p role="alert">{state.error}</p>}
      <div className={styles.actions}>
        <Button type="button" onClick={cancel}>
          Cancel
        </Button>
        <Button variant="primary" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save draft"}
        </Button>
      </div>
    </form>
  );
}
