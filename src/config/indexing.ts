export function indexingEnabled(environment: Record<string, string | undefined> = process.env) {
  return (
    environment.APP_ENV === "production" &&
    environment.VERCEL_ENV !== "preview" &&
    environment.REALRANK_INDEXING_ENABLED === "true"
  );
}

export function metadataOrigin(environment: Record<string, string | undefined> = process.env) {
  const configured = environment.APP_URL ? new URL(environment.APP_URL) : null;
  if (configured && !["localhost", "127.0.0.1"].includes(configured.hostname)) return configured;
  const deployment =
    environment.VERCEL_ENV === "preview"
      ? (environment.VERCEL_BRANCH_URL ?? environment.VERCEL_URL)
      : (environment.VERCEL_PROJECT_PRODUCTION_URL ?? environment.VERCEL_URL);
  return deployment
    ? new URL("https://" + deployment)
    : (configured ?? new URL("http://localhost:3000"));
}

export function profileCanIndex(profile: { verified: boolean; description: string | null }) {
  return profile.verified && Boolean(profile.description?.trim());
}
