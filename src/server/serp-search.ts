export type SerpSecrets = Partial<Record<"SERPAPI_KEYS" | `SERP_API_KEY_${1 | 2 | 3 | 4 | 5}`, string>>;

export function searchKeys(env: SerpSecrets) {
  return [...new Set([...(env.SERPAPI_KEYS || "").split(","), env.SERP_API_KEY_1,
    env.SERP_API_KEY_2, env.SERP_API_KEY_3, env.SERP_API_KEY_4, env.SERP_API_KEY_5]
    .map(key => key?.trim()).filter((key): key is string => !!key))];
}

const retryAfter = new Map<string, number>();

export async function serpSearch(params: URLSearchParams, keys: string[]) {
  const query = new URLSearchParams(params);
  query.delete("slot");
  for (const key of keys) {
    if ((retryAfter.get(key) || 0) > Date.now()) continue;
    query.set("api_key", key);
    try {
      const response = await fetch("https://serpapi.com/search.json?" + query, {
        headers: { Accept: "application/json" }, signal: AbortSignal.timeout(10000),
      });
      const data = await response.json();
      if (response.status === 429 || /quota|run out of searches|searches.*exhausted|rate limit/i.test(String(data.error || ""))) {
        retryAfter.set(key, Date.now() + 60_000);
        continue;
      }
      if (!response.ok) return Response.json({ error: "SerpApi search failed" }, { status: response.status });
      return Response.json(data, { headers: { "Cache-Control": data.error ? "no-store" : "public, max-age=1800" } });
    } catch {
      return Response.json({ error: "SerpApi unavailable" }, { status: 502 });
    }
  }
  return Response.json({ error: keys.length ? "Search quota exhausted" : "Search keys unavailable" }, { status: keys.length ? 429 : 503 });
}
