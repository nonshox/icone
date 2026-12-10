export type LocationFilter = {
  city?: string;
  cityId?: string;
  district?: string;
  districtId?: string;
  regionId?: string;
  /** Human names a candidate city/district may match. */
  locationNames: Set<string>;
  /** Names a candidate district may match when a district is selected. */
  districtNames: Set<string>;
  /** Region names for a selected region. */
  regionNames: Set<string>;
};

/**
 * Location matching that tolerates the deployed schema.
 *
 * `barbers` has no cityId/districtId/regionId columns yet, so an id filter can
 * only match when a row happens to carry the id. The resolved place *names*
 * are the reliable fallback; both are accepted.
 */
export function matchesLocation(
  candidate: {
    city: string;
    district: string;
    cityId?: string;
    districtId?: string;
    regionId?: string;
  },
  filter: LocationFilter,
): boolean {
  if (filter.city || filter.cityId) {
    const idOk = Boolean(filter.cityId && candidate.cityId === filter.cityId);
    const nameOk =
      filter.locationNames.has(candidate.city) || filter.locationNames.has(candidate.district);
    if (!idOk && !nameOk) return false;
  }

  if (filter.district || filter.districtId) {
    const idOk = Boolean(filter.districtId && candidate.districtId === filter.districtId);
    const nameOk = filter.districtNames.has(candidate.district);
    if (!idOk && !nameOk) return false;
  }

  if (filter.regionId) {
    const idOk = candidate.regionId === filter.regionId;
    const nameOk =
      filter.regionNames.has(candidate.city) || filter.regionNames.has(candidate.district);
    if (!idOk && !nameOk) return false;
  }

  return true;
}
