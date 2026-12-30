import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import type { LookupFunction } from "node:net";
import { isBlockedAddress, validateSafePublicUrl } from "./ssrf";

const MAX_BYTES = 1_500_000;
const MAX_REDIRECTS = 3;

export interface SafeFetchResult {
  status: number;
  url: string;
  text: string;
}

/**
 * DNS lookup that refuses private addresses. Because the socket uses this exact result,
 * a name cannot be checked as public and then re-resolved to an internal address.
 */
export function createGuardedLookup(isBlocked: (address: string) => boolean): LookupFunction {
  return (hostname, options, callback) => {
    dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return callback(err, "", 0);
      if (addresses.length === 0 || addresses.some((a) => isBlocked(a.address))) {
        return callback(new Error("Blocked: address is not public"), "", 0);
      }
      if (options.all) {
        return callback(null, addresses);
      }
      callback(null, addresses[0].address, addresses[0].family);
    });
  };
}

/** One GET request with a size cap and a hard deadline. Does not follow redirects. */
export function requestOnce(
  url: string,
  timeoutMs: number,
  isBlocked: (address: string) => boolean = isBlockedAddress
): Promise<{ status: number; location?: string; text: string }> {
  return new Promise((resolve, reject) => {
    const client = url.startsWith("https:") ? https : http;
    const req = client.get(
      url,
      {
        lookup: createGuardedLookup(isBlocked),
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          "User-Agent": "OAuthCompass-ResearchBot/2.0",
          Accept: "text/html,text/plain;q=0.9",
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        const finish = () =>
          resolve({
            status: res.statusCode ?? 0,
            location: res.headers.location,
            text: Buffer.concat(chunks).toString("utf8"),
          });
        res.on("data", (chunk: Buffer) => {
          chunks.push(chunk);
          size += chunk.length;
          if (size > MAX_BYTES) {
            finish();
            res.destroy();
          }
        });
        res.on("end", finish);
        res.on("error", reject);
      }
    );
    req.on("error", reject);
  });
}

/** Fetches a public page, re-validating the address on every redirect. */
export async function safeFetchText(startUrl: string, timeoutMs = 5000): Promise<SafeFetchResult | null> {
  const deadline = Date.now() + timeoutMs;
  let current = startUrl;

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const check = validateSafePublicUrl(current);
      const remaining = deadline - Date.now();
      if (!check.isValid || !check.sanitizedUrl || remaining <= 0) return null;

      const res = await requestOnce(check.sanitizedUrl, remaining);
      if (res.status >= 300 && res.status < 400 && res.location) {
        current = new URL(res.location, check.sanitizedUrl).toString();
        continue;
      }
      return { status: res.status, url: check.sanitizedUrl, text: res.text };
    }
  } catch {
    // Unreachable, blocked or slow sites simply produce no evidence.
  }
  return null;
}
