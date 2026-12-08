/**
 * Helper: fetch /api/places (or load locally) and suggest placeId mappings for lib/seo/cities.ts
 * Usage: run your dev server, then: node scripts-suggest-city-place-ids.mjs
 * Or adapt to import lib/domain/directory with env vars.
 */
const base = process.env.SITE_URL || "https://icone.uz";

async function fetchPlaces(url) {
  const res = await fetch(`${url}/api/places`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function main() {
  const bases = [base];
  if (!process.env.SITE_URL) bases.push("http://localhost:3000");
  let data = null;
  let lastErr = null;
  for (const b of bases) {
    try {
      data = await fetchPlaces(b);
      console.log(`Using: ${b}`);
      break;
    } catch (e) {
      lastErr = e;
      console.error(`Failed (${b}): ${e.message}`);
    }
  }
  if (!data) {
    console.log("Tip: run `npm run dev` then set SITE_URL=http://localhost:3000 and re-run, or fix the API.");
    return;
  }
  const all = [...(data.regions || []), ...(data.cities || []), ...(data.districts || [])];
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
}
main();
