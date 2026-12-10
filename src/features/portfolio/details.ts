export const purposes = [
  { value: "SALE", label: "Sale" },
  { value: "RENT", label: "Rent" },
  { value: "LEASE", label: "Lease" },
] as const;

export function allowedPurposes(category: string | undefined) {
  return purposes.filter(({ value }) =>
    category === "RESIDENTIAL" ? value !== "LEASE" : category !== "LAND_PLOT" || value !== "RENT",
  );
}

export const areaUnits = [
  { value: "SQ_FT", label: "sq. ft.", factor: "0.09290304" },
  { value: "SQ_M", label: "sq. m.", factor: "1" },
  { value: "SQ_YD", label: "sq. yd.", factor: "0.83612736" },
  { value: "ACRE", label: "acres", factor: "4046.8564224" },
  { value: "HECTARE", label: "hectares", factor: "10000" },
] as const;

export function allowedUnits(category: string | undefined) {
  return category === "LAND_PLOT" ? areaUnits : areaUnits.slice(0, 2);
}

export type PortfolioOptions = {
  cities: { id: string; name: string }[];
  landUses: { id: string; name: string }[];
  categories: { id: string; name: string; code: string }[];
  types: {
    id: string;
    name: string;
    categoryId: string;
    code: string;
    supportsConfiguration: boolean;
  }[];
};

export const roomConfigurations = [
  { value: "1RK", label: "1 RK" },
  ...[1, 2, 3, 4].map((count) => ({ value: `${count}BHK`, label: `${count} BHK` })),
  { value: "4BHK+", label: "4 BHK+" },
];
