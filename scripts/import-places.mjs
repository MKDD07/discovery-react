import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";

// Run from the project root with Node 24+. Set SERPAPI_KEYS to comma-separated
// server-side keys, or use the project's existing SerpApi proxy.
const destinations = {
  goa: "Goa India", "kashmir-ladakh": "Kashmir and Ladakh India",
  rajasthan: "Rajasthan India", kerala: "Kerala India", "manali-himachal": "Himachal Pradesh India",
  dubai: "Dubai United Arab Emirates", maldives: "Maldives", bali: "Bali Indonesia",
  thailand: "Thailand", vietnam: "Vietnam", switzerland: "Swiss Alps Switzerland",
  singapore: "Singapore", turkey: "Cappadocia Turkey", japan: "Japan", "greece-santorini": "Santorini Greece",
};
const keys = [...new Set((process.env.SERPAPI_KEYS || "").split(",").map(k => k.trim()).filter(Boolean))];
const direct = keys.length > 0;
const dir = "data/destination-places";
await mkdir(dir, { recursive: true });
const schema = "CREATE TABLE IF NOT EXISTS destination_places (slug TEXT PRIMARY KEY, places_json TEXT NOT NULL);";
const db = new DatabaseSync(":memory:");
db.exec(schema);
const quote = value => "'" + value.replaceAll("'", "''") + "'";
const statements = [schema];
async function search(query, start) {
  while (!direct || keys.length) {
    const url = new URL(direct ? "https://serpapi.com/search.json" : "https://discoveryconvoy.com/api/serp");
    url.search = new URLSearchParams({ engine: "google_maps", type: "search", q: query, hl: "en", start: String(start) });
    if (direct) url.searchParams.set("api_key", keys[0]);
    const response = await fetch(url, { signal: AbortSignal.timeout(45000) });
    const result = await response.json();
    if (direct && (response.status === 429 || /exhausted|run out of searches/i.test(result.error || ""))) {
      keys.shift();
      continue;
    }
    if (response.ok && /no results|hasn.t returned any results|did not match/i.test(result.error || "")) return [];
    if (!response.ok || result.error) throw new Error("Location search failed (HTTP " + response.status + "): " + String(result.error || "").replace(/[a-f0-9]{32,}/gi, "[redacted]"));
    return result.local_results || [];
  }
  throw new Error("Configured search quotas are exhausted");
}
for (const [slug, region] of Object.entries(destinations)) {
  const path = dir + "/" + slug + ".json";
  let places = [];
  try { places = JSON.parse(await readFile(path, "utf8")); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  if (places.length !== 20 || process.argv.includes("--refresh")) {
    const found = new Map();
    for (let page = 0; page < 4 && found.size < 20; page++) {
      const term = ["attractions in ", "landmarks in ", "sights in ", "museums in "][page];
      const rows = await search(term + region, 0);
      for (const row of rows) {
        const image = row.thumbnail;
        if (!row.title || !row.place_id || !image || !/^https:\/\//i.test(image)) continue;
        found.set(row.place_id, { id: row.place_id, name: row.title, address: row.address || "", image,
          category: row.type || "", rating: row.rating ?? null });
      }
    }
    places = [...found.values()].slice(0, 20);
    if (places.length !== 20) throw new Error(slug + ": only " + places.length + " places with photos");
    await writeFile(path + ".tmp", JSON.stringify(places, null, 2) + "\n");
    await rename(path + ".tmp", path);
  }
  const json = JSON.stringify(places);
  statements.push("INSERT INTO destination_places (slug,places_json) VALUES (" + quote(slug) + "," + quote(json) + ") ON CONFLICT(slug) DO UPDATE SET places_json=excluded.places_json;");
  console.log(slug, places.length);
}
const sql = statements.join("\n") + "\n";
db.exec(sql);
await writeFile("data/destination-places.sql.tmp", sql);
await rename("data/destination-places.sql.tmp", "data/destination-places.sql");
