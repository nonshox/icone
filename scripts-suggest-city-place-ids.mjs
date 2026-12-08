/**
 * Helper: fetch /api/places (or load locally) and suggest placeId mappings for lib/seo/cities.ts
 * Usage: run your dev server, then: node scripts-suggest-city-place-ids.mjs
 * Or adapt to import lib/domain/directory with env vars.
 */
const base = process.env.SITE_URL || "http://localhost:3000";

async function main() {
  try {
    const res = await fetch(`${base}/api/places`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const all = [...(data.regions || []), ...(data.cities || []), ...(data.districts || [])];
    // Manual list of city names from cities.ts (keep in sync)
    const targets = [
      { slug: "toshkent", names: ["Toshkent", "Tashkent"] },
      { slug: "samarqand", names: ["Samarqand", "Samarkand"] },
      { slug: "buxoro", names: ["Buxoro", "Bukhara"] },
      { slug: "andijon", names: ["Andijon", "Andijan"] },
      { slug: "fargona", names: ["Farg'ona", "Fergana", "Farg‘ona"] },
      { slug: "namangan", names: ["Namangan"] },
      { slug: "nukus", names: ["Nukus"] },
      { slug: "qarshi", names: ["Qarshi", "Karshi"] },
      { slug: "jizzax", names: ["Jizzax", "Jizzakh"] },
      { slug: "navoiy", names: ["Navoiy", "Navoi"] },
      { slug: "urganch", names: ["Urganch", "Urgench"] },
      { slug: "guliston", names: ["Guliston", "Gulistan"] },
    ];
    for (const t of targets) {
      const found = all.find(p => t.names.some(n => (p.name || "").toLowerCase().includes(n.toLowerCase()) || n.toLowerCase().includes((p.name||"").toLowerCase())));
      console.log(`${t.slug}: ${found ? `placeId="${found.id}" name="${found.name}"` : "NOT FOUND"}`);
    }
  } catch (e) {
    console.error("Failed:", e.message);
    console.log("Tip: start dev server (npm run dev) or set SITE_URL.");
  }
}
main();
