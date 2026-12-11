export function indexingEnabled(environment: Record<string, string | undefined> = process.env) {
  return (
    environment.APP_ENV === "production" &&
    environment.VERCEL_ENV !== "preview" &&
    environment.REALRANK_INDEXING_ENABLED === "true"
  );
}
