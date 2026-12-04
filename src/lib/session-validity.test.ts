import { describe, expect, it } from "vitest";
import { isSessionRevoked } from "./session-validity";

const after = new Date("2026-03-10T10:00:00.000Z");
describe("isSessionRevoked", () => {
  it("never revokes when no cut-off is set", () => {
    expect(isSessionRevoked(0, null)).toBe(false);
    expect(isSessionRevoked(0, undefined)).toBe(false);
  });
  it("revokes sessions issued before the cut-off", () => {
    expect(isSessionRevoked(after.getTime() - 60_000, after)).toBe(true);
    expect(isSessionRevoked(after.getTime() - 1001, after)).toBe(true);
  });
  it("keeps sessions issued at/after the cut-off, within 1 s tolerance", () => {
    expect(isSessionRevoked(after.getTime() - 1000, after)).toBe(false);
    expect(isSessionRevoked(after.getTime() - 500, after)).toBe(false); // iat truncated to seconds
    expect(isSessionRevoked(after.getTime() + 5000, after)).toBe(false);
  });
  it("does not revoke when the issue time is unknown", () => {
    expect(isSessionRevoked(undefined, after)).toBe(false);
    expect(isSessionRevoked(NaN, after)).toBe(false);
  });
});
