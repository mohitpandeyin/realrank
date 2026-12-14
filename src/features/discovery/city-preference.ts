export const discoveryCityCookie = "rr_discovery_city";

export type LiveCityOption = { slug: string; name: string; state?: string };

export function preferredDiscoveryCity(cities: LiveCityOption[], saved?: string) {
  return (
    cities.find((city) => city.slug === saved) ??
    cities.find((city) => city.slug === "indore") ??
    cities[0] ?? { slug: "indore", name: "Indore" }
  );
}
