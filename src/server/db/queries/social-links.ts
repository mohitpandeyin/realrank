import "server-only";
import { sql } from "drizzle-orm";
import { getDatabase } from "@/server/db/client";
import { safeSocialUrl, socialPlatforms, type SocialLink } from "@/features/profile/social-links";

export async function profileSocialLinks(entityId: string, ownerId?: string) {
  const rows = (
    await getDatabase().execute<SocialLink>(sql`
    SELECT s.id,s.platform,s.public_label AS label,s.url FROM entity_social_links s
    JOIN entities e ON e.id=s.entity_id WHERE e.id=${entityId}::uuid
      AND (${ownerId ?? null}::uuid IS NOT NULL AND e.owner_account_id=${ownerId ?? null}::uuid
        OR ${ownerId ?? null}::uuid IS NULL AND e.publication_status='PUBLISHED' AND e.moderation_status='APPROVED')
    ORDER BY s.display_order
  `)
  ).rows;
  return rows.flatMap((row) => {
    const url = safeSocialUrl(row.url);
    return url && socialPlatforms.includes(row.platform) ? [{ ...row, url }] : [];
  });
}

export async function saveSocialLink(
  ownerId: string,
  entityId: string,
  link: SocialLink | null,
  id: string | null,
) {
  return getDatabase().transaction(async (tx) => {
    const entity = (
      await tx.execute<{ slug: string }>(
        sql`SELECT public_slug AS slug FROM entities WHERE id=${entityId}::uuid AND owner_account_id=${ownerId}::uuid FOR UPDATE`,
      )
    ).rows[0];
    if (!entity) return { error: "You cannot edit this profile." };
    if (id) {
      const existing = await tx.execute(
        sql`SELECT 1 FROM entity_social_links WHERE entity_id=${entityId}::uuid AND id=${id}::uuid`,
      );
      if (!existing.rows.length) return { error: "Link no longer exists." };
    }
    if (!link) {
      if (!id) return { error: "Choose a link to remove." };
      await tx.execute(
        sql`DELETE FROM entity_social_links WHERE entity_id=${entityId}::uuid AND id=${id}::uuid`,
      );
    } else {
      const url = safeSocialUrl(link.url);
      if (
        !url ||
        !link.label.trim() ||
        link.label.length > 80 ||
        !socialPlatforms.includes(link.platform)
      )
        return { error: "Enter a valid HTTPS link and a short label." };
      if (id) {
        await tx.execute(
          sql`UPDATE entity_social_links SET platform=${link.platform},public_label=${link.label.trim()},url=${url} WHERE entity_id=${entityId}::uuid AND id=${id}::uuid`,
        );
      } else {
        const result =
          await tx.execute(sql`INSERT INTO entity_social_links(entity_id,platform,public_label,url,display_order)
        SELECT ${entityId}::uuid,${link.platform},${link.label.trim()},${url},n FROM generate_series(1,5) n
        WHERE NOT EXISTS(SELECT 1 FROM entity_social_links WHERE entity_id=${entityId}::uuid AND display_order=n)
        ORDER BY n LIMIT 1 RETURNING id`);
        if (!result.rows.length) return { error: "You can add up to five links." };
      }
    }
    return { slug: entity.slug };
  });
}
