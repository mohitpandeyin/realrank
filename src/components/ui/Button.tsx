import type { ComponentProps } from "react";
import Link from "next/link";
import styles from "./Button.module.css";

type Variant = "primary" | "outline";

export function Button({
  variant = "outline",
  ...props
}: Omit<ComponentProps<"button">, "className"> & { variant?: Variant }) {
  return <button {...props} className={styles.rrButton} data-variant={variant} />;
}

export function ButtonLink({
  variant = "outline",
  ...props
}: Omit<ComponentProps<typeof Link>, "className"> & { variant?: Variant }) {
  return <Link {...props} className={styles.rrButton} data-variant={variant} />;
}
