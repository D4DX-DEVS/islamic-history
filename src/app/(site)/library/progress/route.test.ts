import { describe, expect, it, vi } from "vitest";

vi.mock("@/server/session", () => ({ getCurrentUser: async () => null }));
vi.mock("@/server/library/progress", () => ({ saveProgress: vi.fn() }));

import type { NextRequest } from "next/server";
import { POST } from "./route";

const call = (origin: string | null) =>
  POST(new Request("http://localhost/library/progress", { method: "POST", headers: { host: "localhost", ...(origin !== null ? { origin } : {}) }, body: "{}" }) as unknown as NextRequest);

describe("library progress beacon origin check", () => {
  it("treats invalid and \"null\" Origin as forbidden (403), not a 500", async () => {
    expect((await call("null")).status).toBe(403);
    expect((await call("not a url")).status).toBe(403);
  });
  it("rejects a foreign origin and lets same-origin / no-origin through to auth (401)", async () => {
    expect((await call("https://evil.test")).status).toBe(403);
    expect((await call("http://localhost")).status).toBe(401);
    expect((await call(null)).status).toBe(401);
  });
});
