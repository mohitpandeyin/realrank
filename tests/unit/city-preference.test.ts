import { expect, it } from "vitest";
import { preferredDiscoveryCity } from "@/features/discovery/city-preference";

it("defaults to Indore, remembers only valid previous cities and falls back safely", () => {
  const cities = [
    { slug: "bhopal", name: "Bhopal" },
    { slug: "indore", name: "Indore" },
  ];
  expect(preferredDiscoveryCity(cities).slug).toBe("indore");
  expect(preferredDiscoveryCity(cities, "bhopal").slug).toBe("bhopal");
  expect(preferredDiscoveryCity(cities, "not-live").slug).toBe("indore");
  expect(preferredDiscoveryCity(cities.slice(0, 1), "indore").slug).toBe("bhopal");
  expect(preferredDiscoveryCity([]).slug).toBe("indore");
});
