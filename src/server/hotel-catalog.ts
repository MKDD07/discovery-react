interface Hotel {
  place_id: string;
  name: string;
  address?: string;
  location?: string;
  rating?: number;
  reviews?: number;
}

const india = new Set(["goa", "kashmir-ladakh", "rajasthan", "kerala", "manali-himachal"]);
const asia = new Set(["dubai", "maldives", "bali", "thailand", "vietnam", "singapore", "turkey", "japan"]);

export function queryHotelCatalog(catalog: Record<string, Hotel[]>, params: URLSearchParams) {
  const placeId = params.get("place_id");
  const region = params.get("region");
  const query = (params.get("q") || "").trim().toLowerCase();
  const limit = Math.min(50, Math.max(0, Number.parseInt(params.get("limit") || "12") || 0));
  const offset = Math.max(0, Number.parseInt(params.get("offset") || "0") || 0);
  const matches = Object.entries(catalog).flatMap(([slug, rows]) => {
    const area = india.has(slug) ? "india" : "international";
    if (!placeId && region && area !== region) return [];
    return rows.filter(h => {
      if (placeId) return h.place_id === placeId;
      if (query === "asia") return asia.has(slug) || india.has(slug);
      return query === area || [slug, h.name, h.address, h.location].join(" ").toLowerCase().includes(query);
    }).map(h => ({ ...h, region: area, search_location: h.location || slug }));
  });
  matches.sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviews || 0) - (a.reviews || 0));
  const hotels = matches.slice(offset, offset + limit);
  return { success: true, hotels, total: hotels.length };
}
