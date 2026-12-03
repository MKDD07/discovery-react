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
const quotaLeft = new Map<string, { left: number; checkedAt: number }>();
const ACCOUNT_TTL_MS = 120_000;

async function checkKeyQuota(key: string): Promise<number> {
  const cached = quotaLeft.get(key);
  if (cached && Date.now() - cached.checkedAt < ACCOUNT_TTL_MS) {
    return cached.left;
  }
  try {
    const res = await fetch(
      `https://serpapi.com/account.json?api_key=${encodeURIComponent(key)}`,
      { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) {
      quotaLeft.set(key, { left: 0, checkedAt: Date.now() });
      return 0;
    }
    const info = (await res.json().catch(() => ({}))) as {
      total_searches_left?: number;
      plan_searches_left?: number;
    };
    const left =
      typeof info.total_searches_left === "number"
        ? info.total_searches_left
        : typeof info.plan_searches_left === "number"
        ? info.plan_searches_left
        : 1;
    quotaLeft.set(key, { left, checkedAt: Date.now() });
    if (left <= 0) retryAfter.set(key, Date.now() + ACCOUNT_TTL_MS);
    return left;
  } catch {
    return 1; // If account check times out, still allow search attempt
  }
}

async function orderAvailableKeys(keys: string[]): Promise<string[]> {
  const now = Date.now();
  const active = keys.filter((k) => (retryAfter.get(k) || 0) <= now);
  if (active.length <= 1) return active;

  // Check all keys in parallel at once (0 search credits) and pick keys with tokens left first
  const results = await Promise.all(
    active.map(async (key) => ({ key, left: await checkKeyQuota(key) }))
  );
  return results
    .filter((r) => r.left > 0)
    .sort((a, b) => b.left - a.left)
    .map((r) => r.key);
}

export async function serpSearch(params: URLSearchParams, keys: string[]) {
  const query = new URLSearchParams(params);
  query.delete("slot");

  let lastStatus = keys.length ? 429 : 503;
  let lastError = keys.length ? "Search quota exhausted" : "Search keys unavailable";

  const orderedKeys = await orderAvailableKeys(keys);

  for (const key of orderedKeys) {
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
        quotaLeft.set(key, { left: 0, checkedAt: Date.now() });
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
