import { searchCityCatalog } from "@/server/db/queries/city-catalog";

export async function GET(request: Request) {
  const queries = new URL(request.url).searchParams.getAll("q");
  if (queries.length !== 1 || queries[0].length > 80)
    return Response.json({ cities: [] }, { status: 400 });

  const cities = await searchCityCatalog(queries[0]);
  return Response.json(
    { cities },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=60" } },
  );
}
