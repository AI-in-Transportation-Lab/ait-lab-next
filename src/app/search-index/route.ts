import { buildSearchIndex } from "@/lib/search/build-index";

/** Static at build: nothing here reads request data, and getPublications() caches itself with 'use cache'. */
export async function GET() {
  const index = await buildSearchIndex();
  return Response.json(index, {
    headers: { "Cache-Control": "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
