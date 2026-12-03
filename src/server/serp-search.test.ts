import { describe, it, expect, vi, beforeEach } from "vitest";
import { serpSearch, searchKeys } from "./serp-search";

describe("serpSearch multi-key fallback", () => {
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

  it("falls back to the next key when a key returns 429 or quota error", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Your account has run out of searches." }), { status: 429 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Invalid API key" }), { status: 401 })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ best_flights: [{ price: 4100 }] }), { status: 200 })
      );

    const res = await serpSearch(new URLSearchParams({ engine: "google_flights", q: "DEL-BOM" }), [
      "exhausted-key",
      "bad-key",
      "good-key",
    ]);

    expect(res.status).toBe(200);
    const body = (await res.json()) as { best_flights: Array<{ price: number }> };
    expect(body.best_flights[0].price).toBe(4100);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
