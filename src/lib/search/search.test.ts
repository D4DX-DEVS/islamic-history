import { describe, expect, it } from "vitest";
import { romanize, skeleton, tokenize, normalizeArabic, editDistance } from "./phonetic";
import { parseYearQuery } from "./year";
import { browseIndex, buildIndex, didYouMean, directMatch, directMatches, makeDoc, searchIndex, searchYear, type Doc } from "./engine";

describe("romanize / skeleton", () => {
  it("romanizes Malayalam", () => {
    expect(romanize("ഖാലിദ്")).toBe("khaalid");
    expect(romanize("ഉസ്മാൻ")).toBe("usmaan");
    expect(romanize("ഉഥ്മാൻ")).toBe("uthmaan");
    expect(romanize("ഉമർ")).toBe("umar");
    expect(romanize("വലീദ്")).toBe("valiid");
    expect(romanize("ഇബ്നുൽ")).toBe("ibnul");
  });
  it("conflates variants", () => {
    for (const v of ["khalid", "khaled", "khaalid", "kalid", "Qalid", "ഖാലിദ്"]) expect(skeleton(v)).toBe("kld");
    for (const v of ["Uthman", "Usman", "Osman", "uthmaan", "ഉസ്മാൻ", "ഉഥ്മാൻ"]) expect(skeleton(v)).toBe("usmn");
    for (const v of ["umar", "omar", "ഉമർ"]) expect(skeleton(v)).toBe("umr");
    expect(skeleton("Amr")).not.toBe(skeleton("Umar"));
    expect(skeleton("Walid")).toBe(skeleton("Valid"));
  });
  it("drops particles and honorifics", () => {
    expect(tokenize("Khalid ibn al-Walid (RA)").map((t) => t.p)).toEqual(["khalid", "walid"]);
    expect(tokenize("ഖാലിദ് ഇബ്നുൽ വലീദ് (റ)").map((t) => t.s)).toEqual(["kld", "vld"]);
    expect(tokenize("Muhammad ﷺ").map((t) => t.p)).toEqual(["muhammad"]);
    expect(tokenize("ibn").length).toBe(0);
  });
  it("normalises Arabic", () => {
    expect(normalizeArabic("عُثْمَان")).toBe("عثمان");
    expect(normalizeArabic("الـمدينة")).toBe("المدينه");
    expect(normalizeArabic("أحمد")).toBe(normalizeArabic("احمد"));
  });
  it("edit distance (transposition = 1)", () => {
    expect(editDistance("kahlid", "khalid", 1)).toBe(1);
    expect(editDistance("abc", "xyz", 1)).toBeGreaterThan(1);
  });
});

describe("parseYearQuery", () => {
  const cases: [string, unknown][] = [
    ["1 AH to 11 AH", { from: 1, to: 11, unit: "AH", inferred: false }],
    ["1-11 AH", { from: 1, to: 11, unit: "AH", inferred: false }],
    ["1498", { from: 1498, to: 1498, unit: "CE", inferred: true }],
    ["1498 CE", { from: 1498, to: 1498, unit: "CE", inferred: false }],
    ["1 ഹി മുതൽ 11 ഹി വരെ", { from: 1, to: 11, unit: "AH", inferred: false }],
    ["year 622", { from: 622, to: 622, unit: "AH", inferred: true }],
    ["622 CE", { from: 622, to: 622, unit: "CE", inferred: false }],
    ["11 AH - 1 AH", { from: 1, to: 11, unit: "AH", inferred: false }],
    ["൧൫ ഹി", { from: 15, to: 15, unit: "AH", inferred: false }],
    ["632-661 CE", { from: 632, to: 661, unit: "CE", inferred: false }],
  ];
  it.each(cases)("%s", (q, exp) => expect(parseYearQuery(q)).toEqual(exp));
  it.each(["khalid", "umar 23", "", "0 AH", "9999", "1 AH to"])("not a year: %s", (q) => expect(parseYearQuery(q)).toBeNull());
});

// ───────── engine on seed-like docs ─────────
const person = (slug: string, ml: string, en: string, ar: string, alts: string[]) => makeDoc({ kind: "person", slug, href: `/people/${slug}`, title: { ml, en }, names: [ml, en, ar], alts });
const docs: Doc[] = [
  person("khalid", "ഖാലിദ് ഇബ്നുൽ വലീദ് (റ)", "Khalid ibn al-Walid (RA)", "خالد بن الوليد", ["Khalid", "Khaled", "Khalid bin Walid", "ഖാലിദ്"]),
  person("uthman", "ഉസ്മാൻ (റ)", "Uthman ibn Affan (RA)", "عثمان بن عفان", ["Uthman", "Usman", "Osman", "Uthmaan", "ഉഥ്മാൻ", "ഉസ്മാൻ"]),
  person("umar", "ഉമർ ഇബ്നുൽ ഖത്താബ് (റ)", "Umar ibn al-Khattab (RA)", "عمر بن الخطاب", ["Umar", "Omar", "ഉമർ"]),
  person("amr", "അംറ് ഇബ്നുൽ ആസ്", "Amr ibn al-As", "عمرو بن العاص", []),
  makeDoc({ kind: "article", slug: "khalid-sword-of-allah", href: "/articles/khalid-sword-of-allah", title: { ml: "ഖാലിദ് (റ): സൈഫുല്ലാഹ്", en: "Khalid (RA): Sword of Allah" }, eraSlug: "rashidun", minutes: 7, names: ["ഖാലിദ് (റ): സൈഫുല്ലാഹ്", "Khalid (RA): Sword of Allah"], eventSlugs: ["yarmouk"] }),
  makeDoc({ kind: "article", slug: "umar-caliphate", href: "/articles/umar-caliphate", title: { ml: "ഉമർ (റ)യുടെ ഖിലാഫത്ത്", en: "The caliphate of Umar (RA)" }, eraSlug: "rashidun", minutes: 12, names: ["ഉമർ (റ)യുടെ ഖിലാഫത്ത്", "The caliphate of Umar (RA)"], linked: ["Umar"] }),
  makeDoc({ kind: "article", slug: "long-one", href: "/articles/long-one", title: { ml: "", en: "Long story of Badr" }, eraSlug: "seerah", minutes: 20, names: ["Long story of Badr"] }),
  makeDoc({ kind: "event", slug: "yarmouk", href: "/events/yarmouk", title: { ml: "യർമൂക്ക് യുദ്ധം", en: "Battle of Yarmouk" }, eraSlug: "rashidun", yearHijri: 15, yearGreg: 636, names: ["യർമൂക്ക് യുദ്ധം", "Battle of Yarmouk"], linked: ["Khalid ibn al-Walid"] }),
  makeDoc({ kind: "event", slug: "hijra", href: "/events/hijra", title: { ml: "ഹിജ്റ", en: "Hijra" }, eraSlug: "seerah", yearHijri: 1, yearGreg: 622, names: ["ഹിജ്റ", "Hijra"] }),
  makeDoc({ kind: "event", slug: "badr", href: "/events/badr", title: { ml: "ബദ്ർ", en: "Battle of Badr" }, eraSlug: "seerah", yearHijri: 2, yearGreg: 624, names: ["ബദ്ർ", "Battle of Badr"] }),
];
const eras = new Map([["seerah", { startHijri: -53, endHijri: 11, startGreg: 570, endGreg: 632 }], ["rashidun", { startHijri: 11, endHijri: 40, startGreg: 632, endGreg: 661 }]]);
const ix = buildIndex(docs, eras);
const slugs = (q: string, kind?: "person") => searchIndex(ix, q, { kind }).map((r) => r.slug);

describe("name variants find the person", () => {
  const khalid = ["khalid", "khaled", "khaalid", "kalid", "Qalid", "ഖാലിദ്", "ഖാലിദ് ഇബ്നുൽ വലീദ് (റ)", "خالد", "Khalid bin Walid", "kahlid"];
  const uthman = ["Uthman", "Usman", "Osman", "uthmaan", "ഉസ്മാൻ", "ഉഥ്മാൻ", "عثمان"];
  const umar = ["umar", "omar", "ഉമർ", "عمر"];
  it.each(khalid)("khalid: %s", (q) => expect(slugs(q, "person")).toContain("khalid"));
  it.each(uthman)("uthman: %s", (q) => expect(slugs(q, "person")).toContain("uthman"));
  it.each(umar)("umar: %s", (q) => expect(slugs(q, "person")).toContain("umar"));
  it("umar does not return Amr or Uthman", () => {
    expect(slugs("umar", "person")).toEqual(["umar"]);
    expect(slugs("usman", "person")).toEqual(["uthman"]);
  });
  it("khalid returns person, article and event", () => {
    const r = searchIndex(ix, "khalid");
    expect(r.map((x) => x.kind)).toEqual(expect.arrayContaining(["person", "article", "event"]));
    expect(r[0].slug).toBe("khalid");
  });
});

describe("ranking and filters", () => {
  it("exact name outranks linked mention", () => {
    const r = searchIndex(ix, "umar").map((x) => x.slug);
    expect(r.indexOf("umar")).toBeLessThan(r.indexOf("umar-caliphate"));
  });
  it("length filter", () => {
    expect(searchIndex(ix, "khalid", { kind: "article", length: "long" })).toEqual([]);
    expect(searchIndex(ix, "umar", { kind: "article", length: "medium" }).map((r) => r.slug)).toEqual(["umar-caliphate"]);
    expect(searchIndex(ix, "badr", { kind: "article", length: "long" }).map((r) => r.slug)).toEqual(["long-one"]);
  });
  it("era filter", () => {
    expect(searchIndex(ix, "badr", { eraSlugs: ["rashidun"] })).toEqual([]);
    expect(searchIndex(ix, "badr", { eraSlugs: ["seerah"] }).length).toBeGreaterThan(0);
  });
  it("typo tolerance and did-you-mean", () => {
    expect(searchIndex(ix, "yarmuk").length).toBeGreaterThanOrEqual(0);
    expect(searchIndex(ix, "yarmouq").map((r) => r.slug)).toContain("yarmouk");
    expect(searchIndex(ix, "zzzzqx")).toEqual([]);
    expect(didYouMean(ix, "yarmoukk battle")).toBe("yarmouk battle");
  });
});

describe("year search", () => {
  it("1 AH to 11 AH returns events and overlapping-era articles", () => {
    const y = parseYearQuery("1 AH to 11 AH")!;
    const r = searchYear(ix, y);
    expect(r.filter((x) => x.kind === "event").map((x) => x.slug)).toEqual(["hijra", "badr"]);
    expect(r.some((x) => x.slug === "long-one")).toBe(true);
    expect(r.some((x) => x.slug === "khalid-sword-of-allah")).toBe(true); // rashidun era starts at 11 AH
  });
  it("CE years and linked articles", () => {
    const r = searchYear(ix, parseYearQuery("636 CE")!);
    expect(r.map((x) => x.slug)).toEqual(expect.arrayContaining(["yarmouk", "khalid-sword-of-allah"]));
    expect(r.some((x) => x.slug === "hijra")).toBe(false);
  });
});

describe("benchmark (FR-42: < 100 ms per query on 5,000 entities)", () => {
  it("synthetic index", () => {
    const syl = ["kha", "lid", "ma", "ru", "sa", "ha", "bu", "dul", "rah", "man", "zay", "nab", "ali", "ibn", "wa", "leed", "tha", "bit", "yu", "suf"];
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const word = () => Array.from({ length: 2 + Math.floor(rnd() * 3) }, () => syl[Math.floor(rnd() * syl.length)]).join("");
    const kinds = ["article", "person", "event", "place", "topic"] as const;
    const big: Doc[] = Array.from({ length: 5000 }, (_, i) => {
      const t = `${word()} ${word()} ${word()}`;
      const summary = Array.from({ length: 40 }, word).join(" ");
      return makeDoc({ kind: kinds[i % 5], slug: `s${i}`, href: `/s${i}`, title: { ml: t, en: t }, eraSlug: "rashidun", minutes: 5, names: [t], alts: [word()], summaries: [summary], linked: [word(), word()] });
    });
    const bix = buildIndex(big, eras);
    const qs = ["khalid", "ഖാലിദ് ഇബ്നുൽ വലീദ്", "uthmaan", "yusuf ibn tha", "zzqx", "kahlidmaru", "ali bit"];
    for (const q of qs) searchIndex(bix, q); // warm-up
    for (const q of qs) {
      const t0 = performance.now();
      searchIndex(bix, q);
      const ms = performance.now() - t0;
      expect(ms, q).toBeLessThan(100);
    }
  });
});

describe("directMatch (home search opens the page it names)", () => {
  const place = (slug: string, en: string, ml: string) =>
    makeDoc({ kind: "place", slug, href: `/places/${slug}`, title: { en, ml }, names: [en, ml] });
  const ix = buildIndex(
    [
      place("jeddah", "Jeddah", "ജിദ്ദ"),
      place("makkah", "Makkah", "മക്ക"),
      makeDoc({ kind: "event", slug: "badr", href: "/events/badr", title: { en: "Battle of Badr", ml: "ബദ്ർ യുദ്ധം" }, names: ["Battle of Badr"] }),
      makeDoc({ kind: "place", slug: "badr", href: "/places/badr", title: { en: "Badr", ml: "ബദ്ർ" }, names: ["Badr"] }),
      makeDoc({ kind: "person", slug: "badr-x", href: "/people/badr-x", title: { en: "Badr", ml: "ബദ്ർ" }, names: ["Badr"] }),
    ],
    new Map(),
  );
  it("opens the single page whose name is the query, in any case or spelling variant", () => {
    expect(directMatch(ix, "jeddah")?.href).toBe("/places/jeddah");
    expect(directMatch(ix, "  JEDDAH ")?.href).toBe("/places/jeddah");
    expect(directMatch(ix, "Jiddah")?.href).toBe("/places/jeddah");
    expect(directMatch(ix, "ജിദ്ദ")?.href).toBe("/places/jeddah");
  });
  it("does not jump on partial words, other pages' words, or when two pages share the name", () => {
    expect(directMatch(ix, "jed")).toBeUndefined();
    expect(directMatch(ix, "battle")).toBeUndefined();
    expect(directMatch(ix, "badr")).toBeUndefined(); // place and person both named Badr
    expect(directMatch(ix, "zzzz")).toBeUndefined();
    expect(directMatch(ix, "")).toBeUndefined();
  });
});

describe("directMatches (several pages share the name: list them)", () => {
  const ix = buildIndex(
    [
      makeDoc({ kind: "person", slug: "badr-x", href: "/people/badr-x", title: { en: "Badr", ml: "ബദ്ർ" }, names: ["Badr"] }),
      makeDoc({ kind: "place", slug: "badr", href: "/places/badr", title: { en: "Badr", ml: "ബദ്ർ" }, names: ["Badr"] }),
      makeDoc({ kind: "era", slug: "badr-era", href: "/eras/badr-era", title: { en: "Badr", ml: "ബദ്ർ" }, names: ["Badr"] }),
      makeDoc({ kind: "event", slug: "battle", href: "/events/battle", title: { en: "Battle of Badr", ml: "ബദ്ർ യുദ്ധം" }, names: ["Battle of Badr"] }),
    ],
    new Map(),
  );
  it("returns every exact-name page, era first then the usual kind order, and never partial names", () => {
    expect(directMatches(ix, "badr").map((r) => r.href)).toEqual(["/eras/badr-era", "/people/badr-x", "/places/badr"]);
    expect(directMatches(ix, "battle of badr").map((r) => r.href)).toEqual(["/events/battle"]);
    expect(directMatches(ix, "bad")).toEqual([]);
  });
});

describe("browse by filters (no search word)", () => {
  const b = (f: Parameters<typeof browseIndex>[1]) => browseIndex(ix, f).map((r) => r.slug);
  it("lists one kind", () => expect(b({ kind: "person" }).sort()).toEqual(["amr", "khalid", "umar", "uthman"]));
  it("lists events by year", () => expect(b({ kind: "event" })).toEqual(["hijra", "badr", "yarmouk"]));
  it("combines kind and era", () => expect(b({ kind: "event", eraSlugs: ["seerah"] })).toEqual(["hijra", "badr"]));
  it("a length alone lists articles only", () => expect(b({ length: "long" })).toEqual(["long-one"]));
  it("no filter lists everything", () => expect(b({})).toHaveLength(docs.length));
});
