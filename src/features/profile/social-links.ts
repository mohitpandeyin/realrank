export const socialPlatforms = [
  "INSTAGRAM",
  "FACEBOOK",
  "YOUTUBE",
  "LINKEDIN",
  "X",
  "WEBSITE",
  "OTHER",
] as const;
export type SocialPlatform = (typeof socialPlatforms)[number];
export type SocialLink = { id: string; platform: SocialPlatform; label: string; url: string };

export function safeSocialUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && url.hostname && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export const socialNames: Record<SocialPlatform, string> = {
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  YOUTUBE: "YouTube",
  LINKEDIN: "LinkedIn",
  X: "X",
  WEBSITE: "Website",
  OTHER: "Other",
};
