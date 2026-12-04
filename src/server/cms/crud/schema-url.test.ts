import { describe, expect, it } from "vitest";
import type { FieldDef } from "./types";
import { fieldSchema } from "./schema";

const f = (allowPath: boolean) => ({ name: "u", label: "U", type: "url", allowPath }) as unknown as FieldDef;
const ok = (allowPath: boolean, v: string) => fieldSchema(f(allowPath)).safeParse(v).success;

describe("url field hardening", () => {
  it("accepts https URLs and plain paths", () => {
    expect(ok(true, "https://example.org/a")).toBe(true);
    expect(ok(true, "/eras/x")).toBe(true);
  });
  it("rejects protocol-relative, backslash and control-character values", () => {
    for (const bad of ["//evil.com", "/\\evil.com", "/\u0001x", "/a\u007fb", "https://evil.com/\u0000", "javascript:alert(1)"]) expect(ok(true, bad), JSON.stringify(bad)).toBe(false);
    expect(ok(false, "/eras/x")).toBe(false); // paths only when allowed
    expect(ok(false, "https://exa\u0001mple.com")).toBe(false);
  });
});
