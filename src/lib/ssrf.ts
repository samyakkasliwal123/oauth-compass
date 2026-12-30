import { isIP } from "node:net";

export interface SafeUrlValidationResult {
  isValid: boolean;
  sanitizedUrl?: string;
  errorMessage?: string;
  hostname?: string;
}

function isPrivateIPv4(ip: string): boolean {
  const [a, b, c] = ip.split(".").map(Number);
  return (
    a === 0 || // current network
    a === 10 || // private
    a === 127 || // loopback
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 169 && b === 254) || // link-local and cloud metadata
    (a === 172 && b >= 16 && b <= 31) || // private
    (a === 192 && b === 168) || // private
    (a === 192 && b === 0 && (c === 0 || c === 2)) || // reserved and documentation
    (a === 198 && (b === 18 || b === 19)) || // benchmarking
    (a === 198 && b === 51 && c === 100) || // documentation
    (a === 203 && b === 0 && c === 113) || // documentation
    a >= 224 // multicast and reserved
  );
}

/**
 * True when an IP address must never be contacted by the server.
 * Anything that is not a recognisable public address is treated as blocked.
 */
export function isBlockedAddress(address: string): boolean {
  const version = isIP(address);
  if (version === 4) return isPrivateIPv4(address);
  if (version !== 6) return true;

  // Only global unicast (2000::/3) is public. This excludes loopback, unique-local,
  // link-local, multicast and IPv4-mapped addresses.
  const groups = address.toLowerCase().split(":");
  const first = parseInt(groups[0] || "0", 16);
  if (first < 0x2000 || first > 0x3fff) return true;
  if (first === 0x2002) return true; // 6to4 can embed a private IPv4 address
  if (first === 0x2001 && ["", "0", "0000", "db8", "0db8"].includes(groups[1])) return true; // Teredo, documentation
  return false;
}

const BLOCKED_SUFFIXES = [".local", ".internal", ".localhost", ".home.arpa", ".lan"];

/**
 * Validates a user-supplied URL before the server contacts it.
 * This checks the URL itself; safe-fetch.ts also checks every address the name resolves to.
 */
export function validateSafePublicUrl(rawInput: string): SafeUrlValidationResult {
  const fail = (errorMessage: string): SafeUrlValidationResult => ({ isValid: false, errorMessage });

  const trimmed = typeof rawInput === "string" ? rawInput.trim() : "";
  if (!trimmed) return fail("URL cannot be empty.");

  const hasHttp = /^https?:\/\//i.test(trimmed);
  if (!hasHttp && /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(trimmed)) {
    return fail("Only HTTP and HTTPS addresses are allowed.");
  }

  let parsed: URL;
  try {
    parsed = new URL(hasHttp ? trimmed : `https://${trimmed}`);
  } catch {
    return fail("That does not look like a valid website address.");
  }

  if (parsed.username || parsed.password) {
    return fail("Addresses containing a user name or password are not allowed.");
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  const bareHost = hostname.replace(/^\[|\]$/g, "");

  if (isIP(bareHost)) {
    if (isBlockedAddress(bareHost)) {
      return fail(`'${bareHost}' is a private or reserved network address.`);
    }
  } else if (
    !/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(hostname) ||
    BLOCKED_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  ) {
    return fail(`'${hostname}' is not a public website address.`);
  }

  if (parsed.port && !["80", "443", "8080", "8443"].includes(parsed.port)) {
    return fail(`Port ${parsed.port} is not allowed.`);
  }

  if (parsed.protocol === "http:") {
    parsed.protocol = "https:";
    if (parsed.port === "80") parsed.port = "";
  }
  parsed.hostname = hostname;

  return { isValid: true, sanitizedUrl: parsed.toString(), hostname };
}
