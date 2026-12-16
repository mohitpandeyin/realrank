import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { can } from "@/features/auth/policy";
import { ReviewForm } from "@/features/portfolio-review/ReviewForm";
import { areaUnits, purposes } from "@/features/portfolio/details";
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
    project.category,
    project.propertyType,
    project.configuration,
    project.area &&
      [Number(project.area), areaUnits.find(({ value }) => value === project.areaUnit)?.label]
        .filter(Boolean)
        .join(" "),
    ...project.landUses,
  ].filter(Boolean);
  return (
    <section className={styles.page}>
      <header>
        <Link href="/admin">Back to review queue</Link>
        <h1>{project.title}</h1>
        <p>{details.join(" · ")}</p>
      </header>
      {project.revision && (
        <p>
          Published project update. Existing approved content and photos stay live until approval.
          {project.originalSlug && (
            <>
              {" "}
              <Link href={`/entity/${project.entitySlug}/portfolio/${project.originalSlug}`}>
                View current project
              </Link>
            </>
          )}
        </p>
      )}
      {project.description && <p className={styles.detailsText}>{project.description}</p>}
      <ReviewForm
        id={project.id}
        submitted={project.submitted}
        photos={project.photos}
        photoPlan={project.photoPlan}
        removedPhotos={project.removedPhotos}
        revision={project.revision}
      />
    </section>
  );
}
