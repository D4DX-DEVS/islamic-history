import { describe, expect, it } from "vitest";
import { safeAdminNext, isSixDigits } from "./login-helpers";

describe("safeAdminNext", () => {
  it("accepts admin paths", () => {
    expect(safeAdminNext("/admin")).toBe("/admin");
    expect(safeAdminNext("/admin/articles?x=1")).toBe("/admin/articles?x=1");
  });
  it("rejects everything else", () => {
    for (const v of [undefined, "", "//evil.com", "https://evil.com", "/", "/adminx", "/foo", "/\\evil", "/admin/login"]) {
      expect(safeAdminNext(v)).toBe("/admin");
    }
  });
});
describe("isSixDigits", () => {
  it("validates", () => {
    expect(isSixDigits("123456")).toBe(true);
    expect(isSixDigits("12345a")).toBe(false);
  });
});
