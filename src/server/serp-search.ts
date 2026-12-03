export type SerpSecrets = Partial<
  Record<
    | "SERPAPI_KEYS"
    | "SERP_API_KEY"
    | "SERPAPI_KEY"
    | `SERP_API_KEY_${1 | 2 | 3 | 4 | 5}`
    | `SERPAPI_KEY_${1 | 2 | 3 | 4 | 5}`,
    string
  >
>;

export function searchKeys(env: SerpSecrets) {
  return [
    ...new Set(
      [
        ...(env.SERPAPI_KEYS || "").split(","),
        env.SERP_API_KEY_1,
        env.SERP_API_KEY_2,
        env.SERP_API_KEY_3,
        env.SERP_API_KEY_4,
        env.SERP_API_KEY_5,
        env.SERPAPI_KEY_1,
        env.SERPAPI_KEY_2,
        env.SERPAPI_KEY_3,
        env.SERPAPI_KEY_4,
        env.SERPAPI_KEY_5,
        env.SERP_API_KEY,
        env.SERPAPI_KEY,
      ]
        .map((key) => key?.trim())
        .filter((key): key is string => !!key)
    ),
  ];
}

const retryAfter = new Map<string, number>();

export async function serpSearch(params: URLSearchParams, keys: string[]) {
  const query = new URLSearchParams(params);
  query.delete("slot");

  let lastStatus = keys.length ? 429 : 503;
  let lastError = keys.length ? "Search quota exhausted" : "Search keys unavailable";

  for (const key of keys) {
    if ((retryAfter.get(key) || 0) > Date.now()) continue;
    query.set("api_key", key);
    try {
      const response = await fetch("https://serpapi.com/search.json?" + query, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10000),
      });
      const data = (await response.json().catch(() => ({}))) as Record<string, any>;
      const errMsg = String(data?.error || "");
      const isQuotaOrAuth =
        response.status === 429 ||
        response.status === 401 ||
        response.status === 403 ||
        /quota|run out|exhausted|rate limit|limit|invalid api key|suspended/i.test(errMsg);

      if (isQuotaOrAuth || !response.ok || errMsg) {
        retryAfter.set(key, Date.now() + (response.status === 429 ? 60_000 : 300_000));
        lastStatus = response.status || 429;
        lastError = errMsg || "SerpApi key failed";
        continue;
      }

      return Response.json(data, {
        headers: { "Cache-Control": "public, max-age=1800" },
      });
    } catch {
      retryAfter.set(key, Date.now() + 30_000);
      lastStatus = 502;
      lastError = "SerpApi unavailable";
    }
  }

  return Response.json({ error: lastError }, { status: lastStatus });
}
