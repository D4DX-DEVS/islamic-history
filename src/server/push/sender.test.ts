import { describe, expect, it } from "vitest";
import { webpush } from "./sender";

describe("web-push interop", () => {
  it("resolves the real library API (regression: default import was undefined in the bundle)", () => {
    expect(typeof webpush.sendNotification).toBe("function");
    expect(typeof webpush.generateVAPIDKeys).toBe("function");
  });
});
