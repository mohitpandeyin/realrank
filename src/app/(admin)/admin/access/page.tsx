import type { Metadata } from "next";
import { connection } from "next/server";
import { AccessForm } from "@/features/staff/AccessForm";
import { staffAuthConfigured } from "@/server/auth/staff";
import styles from "@/features/staff/StaffAccess.module.css";

export const metadata: Metadata = { title: "Admin access" };

export default async function AdminAccessPage() {
  await connection();
  const enabled = staffAuthConfigured();
  return (
    <div className={styles.wrapper}>
      <section className={styles.page}>
        <span className={styles.eyebrow}>Restricted access</span>
        <h1>Realrank operations</h1>
        <p>
          {enabled
            ? "Only approved team members can access entity, payment and moderation records."
            : "Staff sign-in is unavailable in this environment."}
        </p>
        {enabled && <AccessForm />}
      </section>
    </div>
  );
}
