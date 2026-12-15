import Link from "next/link";
import { redirect } from "next/navigation";

import { can } from "@/features/auth/policy";
import styles from "@/features/support/Support.module.css";
import { readStaffSession } from "@/server/auth/staff";
import { projectsAwaitingReview } from "@/server/db/queries/staff-portfolio";

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeZone: "Asia/Kolkata",
});

export default async function AdminQueuePage({
  searchParams,
}: {
  searchParams: Promise<{ review?: string | string[] }>;
}) {
  const staff = await readStaffSession();
  if (!staff) redirect("/admin/access");
  if (!can(staff.role, "moderation:manage")) redirect("/admin/support");

  const projects = await projectsAwaitingReview(staff.id);
  const { review } = await searchParams;
  return (
    <section className={styles.page}>
      <header>
        <h1>Review queue</h1>
        <p>Projects awaiting a publishing decision.</p>
      </header>
      {review === "published" && <p role="status">Project approved and published.</p>}
      {review === "returned" && <p role="status">Project returned to the owner.</p>}
      {projects.length ? (
        <ul className={styles.records}>
          {projects.map((project) => (
            <li key={project.id}>
              <Link href={`/admin/review/${project.id}`}>{project.title}</Link>
              <p>
                {[
                  project.revision ? "Published project update" : null,
                  project.entity_name,
                  project.city,
                  dateFormat.format(new Date(project.submitted)),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p>No projects awaiting review.</p>
      )}
    </section>
  );
}
