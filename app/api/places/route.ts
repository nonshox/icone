import { loadCategories, loadPlaces } from "@/lib/domain/directory";
import { apiError, apiOk } from "@/lib/http";

/** GET /api/places — Uzbekistan regions, cities, districts and categories. */
export async function GET() {
  try {
    const [places, categories] = await Promise.all([
      loadPlaces(),
      loadCategories(),
    ]);
    return apiOk({
      regions: places.regions,
      cities: places.cities,
      districts: places.districts,
      categories,
    });
  } catch (error) {
    console.error("[api] places failed", error);
    return apiError("Could not load locations.", 502, "places_failed");
  }
}
