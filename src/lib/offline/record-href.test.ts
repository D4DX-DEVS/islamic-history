import { describe, expect, it } from "vitest";
import { recordHref } from "./downloads";

describe("recordHref", () => {
  it("opens the page of a downloaded article, era or path", () => {
    expect(recordHref({ id: "article:madinah-state-and-society", kind: "article" })).toBe("/articles/madinah-state-and-society");
    expect(recordHref({ id: "era:abbasid", kind: "era" })).toBe("/eras/abbasid");
    expect(recordHref({ id: "path:start-here", kind: "path" })).toBe("/paths/start-here");
  });
  it("has no page for audio-only and shared records", () => {
    expect(recordHref({ id: "audio:/media/a.mp3", kind: "audio" })).toBeNull();
    expect(recordHref({ id: "__shared__", kind: "shared" })).toBeNull();
  });
});
