import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ButtonLink } from "@/components/ui/Button";
import { OwnerCities } from "@/features/position/OwnerCities";
import { OwnerPosition } from "@/features/position/OwnerPosition";
import { ProfileEditor } from "@/features/profile/ProfileEditor";
import { PortfolioGrid } from "@/features/portfolio/PortfolioGrid";
import { SocialLinks } from "@/features/profile/SocialLinks";
import { profileSocialLinks } from "@/server/db/queries/social-links";
import { ProfileIndex } from "@/features/profile/ProfileIndex";
import { ProfileView } from "@/features/profile/ProfileView";
import styles from "@/features/profile/Profile.module.css";
import { getCitySlotFeeRupees } from "@/server/payments/city-slot-price";
import { ownerCityChoices } from "@/server/db/queries/owner-cities";
import { getOwnerPosition } from "@/server/db/queries/owner-position";
import { ownerPortfolio, portfolioOptions } from "@/server/db/queries/portfolio";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { ownerEntityReview, ownerProfiles, profileCategories } from "@/server/db/queries/profiles";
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

  const [options, items, projectOptions, index, choices, links] = await Promise.all([
    profileCategories(),
    ownerPortfolio(owner.id, profile.id),
    portfolioOptions(owner.id, profile.id),
    getOwnerPosition(owner.id, profile.id),
    ownerCityChoices(owner.id, profile.id),
    profileSocialLinks(profile.id, owner.id),
  ]);
  const review = await ownerEntityReview(owner.id, profile.id);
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
        social={<SocialLinks links={links} entityId={profile.id} />}
        actions={
          <>
            <ProfileEditor
              key={profile.id}
              profile={{
                id: profile.id,
                name: profile.name,
                description: profile.description,
                logo_object_key: profile.logo_object_key,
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
      {review?.moderation_status === "RESTRICTED" && (
        <p role="status">Your public listing is suspended. Contact support for assistance.</p>
      )}
      {review?.request && (
        <section aria-label="Profile changes requested">
          <h2>Latest requested changes</h2>
          <p>{review.request}</p>
        </section>
      )}
      <ProfileIndex index={index} owner />
      <PortfolioGrid
        items={items}
        entitySlug={profile.slug}
        owner={{ entityId: profile.id, options: projectOptions }}
      />
      <OwnerPosition index={index} entityId={profile.id} />
      {profile.published && (
        <OwnerCities
          key={profile.id}
          entityId={profile.id}
          choices={choices}
          slotFee={getCitySlotFeeRupees()}
        />
      )}
    </div>
  );
}
