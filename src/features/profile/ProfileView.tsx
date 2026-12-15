import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { ProfileAvatar } from "./ProfileAvatar";
import { profilePhotoUrl } from "./photo";
import styles from "./Profile.module.css";

export function ProfileView({
  profile,
  actions,
  social,
}: {
  profile: {
    id: string;
    name: string;
    description: string | null;
    categories: string[];
    verified: boolean;
    logo_object_key: string | null;
  };
  actions: ReactNode;
  social?: ReactNode;
}) {
  return (
    <section className={styles.rrIdentity} aria-labelledby="rr-profile-name">
      <ProfileAvatar
        name={profile.name}
        src={profilePhotoUrl(profile.id, profile.logo_object_key)}
      />
      <div className={styles.rrIdentityCopy}>
        <div className={styles.rrTitle}>
          <h1 id="rr-profile-name">{profile.name}</h1>
          {profile.verified && (
            <span
              className={styles.rrVerified}
              role="img"
              aria-label="Phone verified"
              title="Phone verified"
            >
              <ShieldCheck size={21} aria-hidden="true" />
            </span>
          )}
        </div>
        {profile.description && <p>{profile.description}</p>}
        {profile.categories.length > 0 && (
          <ul className={styles.rrCategories} aria-label="Categories">
            {profile.categories.map((category) => (
              <li key={category}>{category}</li>
            ))}
          </ul>
        )}
        {social}
        <div className={styles.rrActions}>{actions}</div>
      </div>
    </section>
  );
}
