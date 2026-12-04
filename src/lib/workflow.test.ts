import { describe, it, expect } from "vitest";
import { canTransition } from "./workflow";
describe("FR-90 review gate", () => {
  it("blocks publish from IN_REVIEW with the FRD message", () => {
    const r = canTransition("IN_REVIEW", "PUBLISHED", "PUBLISHER");
    expect(r).toMatchObject({ ok: false, code: "NOT_APPROVED", error: "Content must be approved by a reviewer first." });
  });
  it("blocks publish from DRAFT even for super admin", () => expect(canTransition("DRAFT", "PUBLISHED", "SUPER_ADMIN").ok).toBe(false));
  it("allows publisher to publish APPROVED", () => expect(canTransition("APPROVED", "PUBLISHED", "PUBLISHER").ok).toBe(true));
  it("only reviewer can approve", () => {
    expect(canTransition("IN_REVIEW", "APPROVED", "PUBLISHER").ok).toBe(false);
    expect(canTransition("IN_REVIEW", "APPROVED", "SUPER_ADMIN").ok).toBe(false);
    expect(canTransition("IN_REVIEW", "APPROVED", "SCHOLARLY_REVIEWER").ok).toBe(true);
  });
  it("translator cannot publish", () => expect(canTransition("APPROVED", "PUBLISHED", "TRANSLATOR").ok).toBe(false));
});
