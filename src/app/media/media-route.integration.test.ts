import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@/server/session", () => ({ getAdminActor: async () => null }));

import { db } from "@/lib/db";
import { deleteMedia, ingestUpload } from "@/server/cms/media";
import { GET, HEAD } from "./[...path]/route";

const RUN = `ITMROUTE${Date.now()}`;
let id = "", url = "";
let actor: { id: string; role: "CONTENT_EDITOR" };
const ctx = (p: string[]) => ({ params: Promise.resolve({ path: p }) });
const get = (p: string, range?: string) => GET(new Request(`http://x/media/${p}`, { headers: range ? { range } : {} }), ctx([p]));

beforeAll(async () => {
  const u = await db.user.findUniqueOrThrow({ where: { email: "editor@local.test" } });
  actor = { id: u.id, role: "CONTENT_EDITOR" };
  const wav = Buffer.alloc(1000, 7); wav.write("RIFF", 0); wav.write("WAVE", 8);
  const r = await ingestUpload(actor, { bytes: wav, meta: { captionMl: RUN, captionEn: "x", credit: "", licence: "", acknowledged: false } });
  if (!r.ok) throw new Error(r.error);
  id = r.media.id; url = r.media.url;
});
afterAll(async () => {
  await deleteMedia(actor, id);
  await db.auditLog.deleteMany({ where: { entityId: id } });
  await db.$disconnect();
});

describe("public media route", () => {
  it("serves the full file with type from the record, nosniff and immutable caching", async () => {
    const res = await get(url.slice(7));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("audio/wav");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("cache-control")).toContain("immutable");
    expect(res.headers.get("accept-ranges")).toBe("bytes");
    expect((await res.arrayBuffer()).byteLength).toBe(1000);
  });
  it("supports Range requests (206) and rejects unsatisfiable ones (416)", async () => {
    const res = await get(url.slice(7), "bytes=10-19");
    expect(res.status).toBe(206);
    expect(res.headers.get("content-range")).toBe("bytes 10-19/1000");
    expect((await res.arrayBuffer()).byteLength).toBe(10);
    expect((await get(url.slice(7), "bytes=-100")).headers.get("content-range")).toBe("bytes 900-999/1000");
    const bad = await get(url.slice(7), "bytes=5000-");
    expect(bad.status).toBe(416);
    expect(bad.headers.get("content-range")).toBe("bytes */1000");
    expect((await HEAD(new Request("http://x"), ctx([url.slice(7)]))).status).toBe(200);
  });
  it("is path-traversal safe and 404s for unknown keys", async () => {
    expect((await GET(new Request("http://x"), ctx(["..", "package.json"]))).status).toBe(404);
    expect((await get("..%2F..%2Fpackage.json")).status).toBe(404);
    expect((await get("0123456789abcdef0123456789abcdef.wav")).status).toBe(404);
  });
});
