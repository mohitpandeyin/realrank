import type { ComponentProps, ReactNode } from "react";
import styles from "./Field.module.css";

export function Input(props: Omit<ComponentProps<"input">, "className">) {
  return <input {...props} className={styles.rrControl} />;
}

export function Select(props: Omit<ComponentProps<"select">, "className">) {
  return <select {...props} className={styles.rrControl} />;
}

export function Textarea(props: Omit<ComponentProps<"textarea">, "className">) {
  return <textarea {...props} className={styles.rrControl} />;
}

export function Field({
  id,
  label,
  help,
  error,
  children,
}: {
  id: string;
  label: string;
  help?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.rrField}>
      <label htmlFor={id}>{label}</label>
      {children}
      {help && <small id={`${id}-help`}>{help}</small>}
      {error && (
        <small id={`${id}-error`} role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
