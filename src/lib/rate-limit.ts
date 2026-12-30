import { isKvConfigured, kvCommand } from "@/lib/kv";

const WINDOW_SECONDS = 600;
const MAX_REQUESTS = 8;
const memory = new Map<string, { count: number; resetAt: number }>();

/**
 * Limits guide generation per visitor, because each run can spend paid API quota.
 * Shared across servers when the database is configured; otherwise best-effort per server.
 */
export async function isRateLimited(visitor: string): Promise<boolean> {
  if (isKvConfigured()) {
    try {
      const window = Math.floor(Date.now() / 1000 / WINDOW_SECONDS);
      const key = `rate:${visitor}:${window}`;
      const count = (await kvCommand<number>("INCR", key)) ?? 0;
      if (count === 1) await kvCommand("EXPIRE", key, WINDOW_SECONDS);
      return count > MAX_REQUESTS;
    } catch (err) {
      console.error("Rate limit storage unavailable, using memory:", err);
    }
  }

  const now = Date.now();
  if (memory.size > 5000) {
    for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k);
  }
  const entry = memory.get(visitor);
  if (!entry || entry.resetAt <= now) {
    memory.set(visitor, { count: 1, resetAt: now + WINDOW_SECONDS * 1000 });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_REQUESTS;
}
