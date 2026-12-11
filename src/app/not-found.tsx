import { CircleAlert } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import styles from "@/components/ui/SystemState.module.css";

export default function NotFound() {
  return (
    <main className={styles.state}>
      <CircleAlert size={32} aria-hidden="true" />
      <h1>This page is no longer available</h1>
      <p>It may have moved or the listing may no longer be public.</p>
      <ButtonLink href="/">Return to Realrank</ButtonLink>
    </main>
  );
}
