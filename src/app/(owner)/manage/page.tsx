import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ButtonLink } from "@/components/ui/Button";
import { ProfileEditor } from "@/features/profile/ProfileEditor";
import { ProfileView } from "@/features/profile/ProfileView";
import styles from "@/features/profile/Profile.module.css";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { ownerProfiles, profileCategories } from "@/server/db/queries/profiles";
import { isPaymentToken } from "@/server/payments/session-token";

export const metadata: Metadata = { title: "Manage profile" };

export default async function ManagePage({
  searchParams,
}: {
  searchParams: Promise<{ listing?: string }>;
}) {
  const token = (await cookies()).get(ownerCookie)?.value;
  const owner = isPaymentToken(token) ? await readOwnerSession(token) : null;
  if (!owner) redirect("/access");

  const [{ listing }, profiles] = await Promise.all([searchParams, ownerProfiles(owner.id)]);
  const profile = listing ? profiles.find(({ slug }) => slug === listing) : profiles[0];
  if (listing && !profile) notFound();
  if (!profile)
    return (
      <section className={styles.rrProfile}>
        <h1>My profile</h1>
        <p>No listings are linked to this account yet.</p>
      </section>
    );

  const options = await profileCategories();
  return (
    <div className={styles.rrProfile}>
      {profiles.length > 1 && (
        <nav className={styles.rrListingPicker} aria-label="Your listings">
          {profiles.map(({ name, slug }) => (
            <ButtonLink
              key={slug}
              href={`/manage?listing=${slug}`}
              aria-current={slug === profile.slug ? "page" : undefined}
            >
              {name}
            </ButtonLink>
          ))}
        </nav>
      )}
      <ProfileView
        profile={profile}
        actions={
          <>
            <ProfileEditor
              key={profile.id}
              profile={{
                id: profile.id,
                name: profile.name,
                description: profile.description,
                category_ids: profile.category_ids,
              }}
              options={options}
            />
            {profile.published && (
              <ButtonLink href={`/entity/${profile.slug}`}>View public listing</ButtonLink>
            )}
          </>
        }
      />
    </div>
  );
}
