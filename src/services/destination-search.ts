interface MapResult {
  place_id: string;
  title: string;
  thumbnail: string;
  address?: string;
  type?: string;
  types?: string[];
  rating?: number;
  reviews?: number;
}

const destSearchCache = new Map<string, Promise<MapResult[]>>();

export async function destinationSearch(kind: "hotels" | "attractions", name: string): Promise<MapResult[]> {
  const key = `${kind}|${name.trim().toLowerCase()}`;
  const cached = destSearchCache.get(key);
  if (cached) return cached;

  const params = new URLSearchParams({ engine: "google_maps", type: "search", hl: "en", q: kind + " in " + name });
  const req = (async () => {
    try {
      const response = await fetch("/api/serp?" + params, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) return [];
      const data = await response.json();
      if (!Array.isArray(data.local_results)) return [];
      return data.local_results.filter((r: MapResult) => r?.place_id && r.title && r.thumbnail?.startsWith("https://")
        && (kind !== "hotels" || [r.type, ...(r.types || [])].some(t => /hotel|resort/i.test(t || ""))));
    } catch { return []; }
  })();

  destSearchCache.set(key, req);
  return req;
}

export function firstTwenty<T>(rows: T[], id: (row: T) => string | undefined) {
  const seen = new Set<string | undefined>();
  return rows.filter(row => {
    const key = id(row);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 20);
}
