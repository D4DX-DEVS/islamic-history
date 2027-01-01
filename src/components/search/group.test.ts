import { describe, expect, it } from "vitest";
import { groupResults, parseSearchParams } from "./group";
import { makeContactSchema, makeDonateSchema } from "../info/schemas";
import { makePhoneSchema, makeSettingsSchema } from "../account/schemas";
import { S } from "@/i18n/strings-account";

const r = (kind: "article" | "person", slug: string) => ({ kind, slug, href: `/${slug}`, title: { ml: slug, en: slug } });

describe("search params", () => {
  it("sanitises", () => {
    const p = parseSearchParams({ q: "  badr ", kind: "bogus", era: ["a", "zzz"], len: "long" }, ["a", "b"]);
    expect(p).toEqual({ q: "badr", kind: "all", eras: ["a"], length: "long", browse: false });
  });
  it("browses only when filters are used without a word", () => {
    const b = (sp: Record<string, string>) => parseSearchParams(sp, ["a"]).browse;
    expect([b({}), b({ q: "badr", kind: "person" })]).toEqual([false, false]);
    expect([b({ kind: "all" }), b({ kind: "person" }), b({ era: "a" }), b({ len: "short" })]).toEqual([true, true, true, true]);
  });
  it("groups in order", () => {
    const g = groupResults([r("person", "p"), r("article", "a")]);
    expect(g.map((x) => x.kind)).toEqual(["article", "person"]);
  });
});

describe("form schemas", () => {
  const v = S.en.validation;
  it("phone", () => {
    const s = makePhoneSchema(v);
    expect(s.safeParse({ phone: "+91 98000 00000" }).success).toBe(true);
    expect(s.safeParse({ phone: "9800000000" }).success).toBe(false);
  });
  it("contact", () => {
    const s = makeContactSchema(v);
    expect(s.safeParse({ name: "A", email: "x", message: "short" }).success).toBe(false);
    expect(s.safeParse({ name: "Ali", email: "a@b.co", message: "A long enough message." }).success).toBe(true);
  });
  it("donate", () => {
    const s = makeDonateSchema(v);
    expect(s.safeParse({ amount: "5", monthly: false, email: "" }).success).toBe(false);
    expect(s.safeParse({ amount: "500", monthly: true, email: "" }).success).toBe(true);
    expect(s.safeParse({ amount: "12.5", monthly: false, email: "" }).success).toBe(false);
  });
  it("settings", () => {
    const s = makeSettingsSchema(v);
    const base = { name: "", email: "", fontSize: "medium", articleView: "short", notifyDaily: false, notifyOnThisDay: false, notifyPath: false, dataSaver: false, simpleMode: false, analytics: false, hijriAdjust: "1" };
    expect(s.safeParse(base).success).toBe(true);
    expect(s.safeParse({ ...base, hijriAdjust: "3" }).success).toBe(false);
    expect(s.safeParse({ ...base, name: "A" }).success).toBe(false);
  });
});
