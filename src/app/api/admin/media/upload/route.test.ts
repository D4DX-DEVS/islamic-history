import { describe, expect, it, vi } from "vitest";

const ingest = vi.fn();
vi.mock("@/server/session", () => ({ getAdminActor: async () => ({ id: "u1", role: "SUPER_ADMIN" }) }));
vi.mock("@/server/cms/media", () => ({ ingestUpload: (...a: unknown[]) => ingest(...a) }));

import { POST } from "./route";

const req = (headers: Record<string, string>, body: BodyInit = "x") =>
  new Request("http://localhost/api/admin/media/upload", { method: "POST", headers: { origin: "http://localhost", host: "localhost", ...headers }, body });
const MP = { "content-type": "multipart/form-data; boundary=zzz" };

describe("upload size gate runs before formData()", () => {
  it("411 when Content-Length is absent", async () => {
    const r = new Request("http://localhost/api/admin/media/upload", { method: "POST", headers: { origin: "http://localhost", host: "localhost", ...MP } });
    const spy = vi.spyOn(r, "formData");
    expect((await POST(r)).status).toBe(411);
    expect(spy).not.toHaveBeenCalled();
  });
  it("411 for a malformed length, 413 for an oversized one, without reading the body", async () => {
    for (const [len, status] of [["abc", 411], ["0", 411], ["999999999999", 413]] as const) {
      const r = req({ ...MP, "content-length": len });
      const spy = vi.spyOn(r, "formData");
      expect((await POST(r)).status, len).toBe(status);
      expect(spy).not.toHaveBeenCalled();
    }
  });
  it("still refuses cross-origin and non-multipart first", async () => {
    expect((await POST(req({ ...MP, origin: "https://evil.test", "content-length": "10" }))).status).toBe(403);
    expect((await POST(req({ "content-type": "text/plain", "content-length": "10" }))).status).toBe(415);
  });
});
