import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { can } from "@/features/auth/policy";
import { entityStatus, rankAmount, changedAt } from "@/features/admin-entities/display";
import { EntityForm } from "@/features/admin-entities/EntityForm";
import styles from "@/features/support/Support.module.css";
import { readStaffSession, uuid } from "@/server/auth/staff";
import { staffEntity, entityActivity } from "@/server/db/queries/staff-entities";

const labels = {
  NOTE: "Note",
  REQUEST_CHANGES: "Changes requested",
  SUSPEND: "Suspended",
  RESTORE: "Restored",
};
export default async function AdminEntityPage({ params }: PageProps<"/admin/entities/[id]">) {
  const staff = await readStaffSession();
  if (!staff) redirect("/admin/access");
  if (!can(staff.role, "moderation:manage")) notFound();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const entity = await staffEntity(staff.id, id);
  if (!entity) notFound();
  const activity = await entityActivity(staff.id, id);
  const published = entity.publication_status === "PUBLISHED";
  const live = published && entity.moderation_status === "APPROVED";
  return (
    <section className={styles.page}>
      <header>
        <Link href="/admin/entities">Back to entities</Link>
        <h1>{entity.public_name}</h1>
        <small>
          {id} · {entityStatus(entity)}
        </small>
      </header>
      <section className={styles.section}>
        <h2>Details</h2>
        <p>
          Publication: {entity.publication_status} · Moderation: {entity.moderation_status}
        </p>
        <p>
          Owner:{" "}
          {entity.owner_id
            ? `${entity.owner_phone ? "••••" + entity.owner_phone : "Phone not verified"} · ${entity.owner_status}`
            : "Unclaimed"}
        </p>
        <p>Public contact: ••••{entity.contact_phone}</p>
        <p>
          Rank total: <strong>{rankAmount(entity.rank_paise)}</strong>
        </p>
        <p>Categories: {entity.categories.join(", ") || "None"}</p>
        {entity.description && <p className={styles.detailsText}>{entity.description}</p>}
        {live && <Link href={`/entity/${entity.public_slug}`}>View public listing</Link>}
        <h2>City coverage</h2>
        {entity.coverage.length ? (
          <ul className={styles.records}>
            {entity.coverage.map((c) => (
              <li key={c.city}>
                {c.city} · {c.status}
                {c.position !== null && ` · #${c.position}`}
              </li>
            ))}
          </ul>
        ) : (
          <p>No active cities.</p>
        )}
      </section>
      <EntityForm
        id={id}
        updated={entity.updated}
        suspend={live}
        restore={published && entity.moderation_status === "RESTRICTED" && entity.restorable}
      />
      <section className={styles.section}>
        <h2>Audit history</h2>
        {activity.length ? (
          <ul className={styles.records}>
            {activity.map((a) => (
              <li key={a.id}>
                <strong>{labels[a.action]}</strong>
                <p>
                  {a.email} · {changedAt(a.created)}
                </p>
                <p className={styles.detailsText}>{a.reason}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p>No staff decisions recorded.</p>
        )}
      </section>
    </section>
  );
}
