import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { can } from "@/features/auth/policy";
import { ReviewForm } from "@/features/portfolio-review/ReviewForm";
import { purposes } from "@/features/portfolio/details";
import { portfolioPrice } from "@/features/portfolio/PortfolioGrid";
import styles from "@/features/support/Support.module.css";
import { readStaffSession, uuid } from "@/server/auth/staff";
import { projectForReview } from "@/server/db/queries/staff-portfolio";

export default async function AdminProjectReview({ params }: PageProps<"/admin/review/[id]">) {
  const staff = await readStaffSession();
  if (!staff) redirect("/admin/access");
  const { id } = await params;
  if (!can(staff.role, "moderation:manage") || !uuid.safeParse(id).success) notFound();
  const project = await projectForReview(staff.id, id);
  if (!project) notFound();

  const details = [
    project.entity_name,
    project.locality,
    project.city,
    purposes.find(({ value }) => value === project.purpose)?.label,
    portfolioPrice(project),
  ].filter(Boolean);
  return (
    <section className={styles.page}>
      <header>
        <Link href="/admin">Back to review queue</Link>
        <h1>{project.title}</h1>
        <p>{details.join(" · ")}</p>
      </header>
      {project.description && <p className={styles.detailsText}>{project.description}</p>}
      <ReviewForm id={project.id} submitted={project.submitted} photos={project.photos} />
    </section>
  );
}
