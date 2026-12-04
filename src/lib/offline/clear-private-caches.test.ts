import { afterEach, describe, expect, it, vi } from "vitest";
import { clearPrivateCaches } from "./clear-private-caches";

afterEach(() => vi.unstubAllGlobals());

describe("clearPrivateCaches", () => {
  it("posts CLEAR_RUNTIME to the controller and deletes page/image caches but keeps downloads", async () => {
    const postMessage = vi.fn();
    const store = new Set(["ih-pages-v1", "ih-images-v1", "ih-static-v1", "ih-saved-v1", "ih-precache-v1", "other"]);
    vi.stubGlobal("navigator", { serviceWorker: { controller: { postMessage } } });
    vi.stubGlobal("caches", { keys: async () => [...store], delete: async (n: string) => store.delete(n) });
    await clearPrivateCaches();
    expect(postMessage).toHaveBeenCalledWith({ type: "CLEAR_RUNTIME" });
    expect([...store].sort()).toEqual(["ih-precache-v1", "ih-saved-v1", "ih-static-v1", "other"]);
  });
  it("never throws when APIs are missing or fail", async () => {
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("caches", undefined);
    await expect(clearPrivateCaches()).resolves.toBeUndefined();
    vi.stubGlobal("navigator", { serviceWorker: { controller: { postMessage: () => { throw new Error("x"); } } } });
    vi.stubGlobal("caches", { keys: async () => { throw new Error("y"); } });
    await expect(clearPrivateCaches()).resolves.toBeUndefined();
  });
});
