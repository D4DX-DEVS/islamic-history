import type { Locale } from "./messages";

const ml = {
  books: "ഗ്രന്ഥങ്ങൾ", booksSub: "ഇസ്‌ലാമിക ചരിത്ര ഗ്രന്ഥങ്ങൾ, അധ്യായം തിരിച്ച് വായിക്കാം.", booksEmpty: "ഗ്രന്ഥങ്ങൾ ഇതുവരെ പ്രസിദ്ധീകരിച്ചിട്ടില്ല.",
  allBooks: "എല്ലാ ഗ്രന്ഥങ്ങളും", by: "രചന", contents: "ഉള്ളടക്കം", intro: "ആമുഖം", chapter: (n: number) => `അധ്യായം ${n}`,
  chapters: (n: number) => `${n} അധ്യായങ്ങൾ`, startReading: "വായന തുടങ്ങുക", readIntro: "ആമുഖം വായിക്കുക",
  footnote: (n: number) => `അടിക്കുറിപ്പ് ${n}`,
  prev: "മുൻ അധ്യായം", next: "അടുത്ത അധ്യായം", minRead: (n: number) => `${n} മിനിറ്റ് വായന`, inThisChapter: "ഈ അധ്യായത്തിൽ", progress: "വായന പുരോഗതി", continueReading: "വായന തുടരുക",
  exploreHint: "പൂർണ ഗ്രന്ഥങ്ങൾ അധ്യായം തിരിച്ച്, അടിക്കുറിപ്പുകൾ സഹിതം.", openBooks: "ഗ്രന്ഥങ്ങൾ തുറക്കുക",
  volumes: "നാല് കാലക്രമങ്ങൾ", volume: (n: number) => `കാലക്രമം ${n}`, hijri: (y: string | number) => `ഹി. ${y}`, greg: (y: string | number) => `ക്രി. ${y}`, comingSoon: "ഉടൻ വരുന്നു", viewChapters: "അധ്യായങ്ങൾ കാണുക", read: "Read", chapterList: "അധ്യായങ്ങൾ", close: "അടയ്ക്കുക",
  related: "ബന്ധപ്പെട്ട ഉള്ളടക്കം", inBooks: "ഗ്രന്ഥങ്ങളിൽ",
  groups: { era: "കാലഘട്ടങ്ങൾ", article: "ലേഖനങ്ങൾ", place: "സ്ഥലങ്ങൾ", event: "ചരിത്രസംഭവങ്ങൾ", timeline: "സമയരേഖ", map: "ഭൂപടങ്ങൾ", person: "വ്യക്തികൾ", dynasty: "രാജവംശങ്ങൾ" },
};
const en: typeof ml = {
  books: "Books", booksSub: "Books on Islamic history, to read chapter by chapter.", booksEmpty: "No books have been published yet.",
  allBooks: "All books", by: "By", contents: "Contents", intro: "Introduction", chapter: (n) => `Chapter ${n}`,
  chapters: (n) => `${n} chapters`, startReading: "Start reading", readIntro: "Read the introduction",
  footnote: (n) => `Footnote ${n}`,
  prev: "Previous chapter", next: "Next chapter", minRead: (n) => `${n} min read`, inThisChapter: "In this chapter", progress: "Reading progress", continueReading: "Continue reading",
  exploreHint: "Complete books, chapter by chapter, with footnotes.", openBooks: "Open books",
  volumes: "Four periods", volume: (n) => `Period ${n}`, hijri: (y) => `${y} AH`, greg: (y) => `${y} CE`, comingSoon: "Coming soon", viewChapters: "View chapters", read: "Read", chapterList: "Chapters", close: "Close",
  related: "Related content", inBooks: "In books",
  groups: { era: "Eras", article: "Articles", place: "Places", event: "Historical events", timeline: "Timeline", map: "Maps", person: "People", dynasty: "Dynasties" },
};

export const BS: Record<Locale, typeof ml> = { ml, en };
