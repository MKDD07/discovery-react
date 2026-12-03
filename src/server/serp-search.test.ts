import { describe, it, expect, vi, beforeEach } from "vitest";
import { serpSearch, searchKeys } from "./serp-search";

describe("serpSearch multi-key quota check & fallback", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("collects both SERP_API_KEY_* and SERPAPI_KEY_* variants", () => {
    const keys = searchKeys({
      SERP_API_KEY_1: "k1",
      SERPAPI_KEY_2: "k2",
      SERPAPI_KEYS: "k3, k4",
    });
    expect(keys).toEqual(["k3", "k4", "k1", "k2"]);
  });

  it("checks all keys in parallel via account.json and uses the one with searches left", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("account.json")) {
        if (url.includes("api_key=exhausted")) {
          return new Response(JSON.stringify({ total_searches_left: 0 }), { status: 200 });
        }
        if (url.includes("api_key=active")) {
          return new Response(JSON.stringify({ total_searches_left: 85 }), { status: 200 });
        }
      }
      if (url.includes("search.json") && url.includes("api_key=active")) {
        return new Response(JSON.stringify({ best_flights: [{ price: 4100 }] }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: "unexpected" }), { status: 429 });
    });

    const res = await serpSearch(new URLSearchParams({ engine: "google_flights", q: "DEL-BOM" }), [
      "exhausted",
      "active",
    ]);

    expect(res.status).toBe(200);
    const body = (await res.json()) as { best_flights: Array<{ price: number }> };
    expect(body.best_flights[0].price).toBe(4100);
    // 2 parallel account.json checks + 1 direct search.json call with "active" (never wasted a search on "exhausted")
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
