import { describe, expect, it } from "vitest";
import { SEED_GUIDES } from "@/data/seeds";
import { OAuthGuide } from "@/types/guide";
import { decodeGuide, encodeGuide } from "./share-link";

describe("self-contained share links", () => {
  it("survives a round trip, but never as a checked guide", async () => {
    for (const guide of SEED_GUIDES) {
      const encoded = await encodeGuide(guide);
      expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(encoded.length).toBeLessThan(16_000);
      expect(await decodeGuide(encoded)).toEqual({ ...guide, isSeeded: false });
    }
  });

  it("keeps non-English text intact", async () => {
    const guide = { ...SEED_GUIDES[0], intendedUseCase: "टिकट बनाएं 🎫" };
    expect((await decodeGuide(await encodeGuide(guide)))?.intendedUseCase).toBe("टिकट बनाएं 🎫");
  });

  it("rejects damaged, unsafe and oversized links", async () => {
    const encoded = await encodeGuide(SEED_GUIDES[0]);
    expect(await decodeGuide("")).toBeNull();
    expect(await decodeGuide("%%%")).toBeNull();
    expect(await decodeGuide(encoded.slice(0, encoded.length / 2))).toBeNull();

    const evil = structuredClone(SEED_GUIDES[0]) as OAuthGuide;
    evil.claims[0].sourceUrl = "javascript:alert(document.domain)";
    expect(await decodeGuide(await encodeGuide(evil))).toBeNull();

    const bomb = { ...SEED_GUIDES[0], overview: "a".repeat(3_000_000) };
    expect(await decodeGuide(await encodeGuide(bomb))).toBeNull();
  });
});
