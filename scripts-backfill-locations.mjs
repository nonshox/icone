/**
 * One-off backfill: match barber.city/district strings to places dataset
 * and set cityId/districtId/regionId where confident.
 *
 * Run with: node scripts-backfill-locations.mjs (adjust imports/env as needed)
 * This is a template — requires Appwrite env vars and may need ts-node/tsx for TS imports.
 */
console.log("Backfill script template. Implement using lib/domain/directory.matchPlace and Appwrite admin SDK.");
console.log("Steps: 1) loadPlaces(), 2) list all barbers, 3) matchPlace(barber.city,...), matchPlace(barber.district,...), 4) update barber with IDs.");
