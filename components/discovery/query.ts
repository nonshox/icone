import type { DiscoveryValue } from "./discovery-search";

/** Keep the landing search URL intentionally small; filters live on /book. */
export function bookPath(value: DiscoveryValue): string {
  const params = new URLSearchParams();
  const query = value.q.trim();
  if (query) params.set("q", query);
  if (value.regionId) params.set("regionId", value.regionId);
  if (value.cityId) params.set("cityId", value.cityId);
  if (value.districtId) params.set("districtId", value.districtId);
  if (value.city.trim()) params.set("city", value.city.trim());
  if (value.date) params.set("date", value.date);
  if (value.lat !== undefined && value.lng !== undefined) {
    params.set("lat", String(value.lat));
    params.set("lng", String(value.lng));
  }

  const search = params.toString();
  return search ? `/book?${search}` : "/book";
}
