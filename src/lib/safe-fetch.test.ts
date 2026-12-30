import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { requestOnce, safeFetchText } from "./safe-fetch";

let server: http.Server;
let base: string;

beforeAll(async () => {
  server = http.createServer((req, res) => {
    if (req.url === "/big") return void res.end("x".repeat(5_000_000));
    if (req.url === "/slow") return;
    res.end("internal secret");
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});
afterAll(() => {
  server.closeAllConnections();
  server.close();
});

describe("safe fetching", () => {
  it("refuses a name that resolves to a private address", async () => {
    await expect(requestOnce(base, 2000)).rejects.toThrow("not public");
  });

  it("reads a page when its address is allowed", async () => {
    const res = await requestOnce(base, 2000, () => false);
    expect(res).toMatchObject({ status: 200, text: "internal secret" });
  });

  it("stops reading very large pages", async () => {
    const res = await requestOnce(`${base}/big`, 2000, () => false);
    expect(res.text.length).toBeLessThan(1_700_000);
  });

  it("gives up on slow servers", async () => {
    await expect(requestOnce(`${base}/slow`, 100, () => false)).rejects.toThrow();
  });

  it("returns null instead of throwing for blocked addresses", async () => {
    expect(await safeFetchText("http://169.254.169.254/latest/meta-data/")).toBeNull();
  });
});
