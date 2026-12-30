import { OAuthGuide } from "@/types/guide";
import { OAuthGuideSchema } from "@/lib/schema";

/**
 * Packs a whole guide into the part of a URL after "#". The link works on any server,
 * for ever, without a database, and the browser never sends that part to the server.
 */
export const SHARED_GUIDE_PATH = "/guides/shared";
const MAX_ENCODED = 60_000;
const MAX_DECODED = 400_000;

export async function encodeGuide(guide: OAuthGuide): Promise<string> {
  const stream = new Blob([JSON.stringify(guide)]).stream().pipeThrough(new CompressionStream("gzip"));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Returns null for anything damaged, oversized or not shaped like a guide. */
export async function decodeGuide(encoded: string): Promise<OAuthGuide | null> {
  if (!encoded || encoded.length > MAX_ENCODED) return null;
  try {
    const binary = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();

    const decoder = new TextDecoder();
    let json = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      json += decoder.decode(value, { stream: true });
      if (json.length > MAX_DECODED) {
        await reader.cancel();
        return null;
      }
    }
    json += decoder.decode();

    const parsed = OAuthGuideSchema.safeParse(JSON.parse(json));
    // A link can be edited by anyone, so it can never claim to be a reviewed guide.
    return parsed.success ? { ...parsed.data, isSeeded: false } : null;
  } catch {
    return null;
  }
}

export async function buildSharePath(guide: OAuthGuide): Promise<string> {
  return `${SHARED_GUIDE_PATH}#${await encodeGuide(guide)}`;
}
