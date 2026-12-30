/**
 * Minimal client for an Upstash-compatible Redis REST API (the "KV" / "Redis" storage
 * option on Vercel). Optional: without it, guides are shared as self-contained links.
 */
function config() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

export function isKvConfigured(): boolean {
  return config() !== null;
}

export async function kvCommand<T = unknown>(...command: (string | number)[]): Promise<T | null> {
  const kv = config();
  if (!kv) return null;
  const res = await fetch(kv.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${kv.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error(`Storage request failed with status ${res.status}`);
  const body = (await res.json()) as { result: T };
  return body.result;
}
