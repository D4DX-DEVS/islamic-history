export type Locale = "ml" | "en";
export const LOCALES: Locale[] = ["ml", "en"];
export const DEFAULT_LOCALE: Locale = "ml";

// UI strings. Content (articles etc.) lives in the DB. Navigation labels per FRD §3 / NAV-01.
export const messages = {
  ml: {
    appName: "ഇസ്‌ലാമിക ചരിത്രം",
    nav: { label: "പ്രധാന മെനു", home: "ഹോം", chapters: "അധ്യായങ്ങൾ", topics: "വിഷയങ്ങൾ", search: "തിരയുക", library: "എന്റെ ലൈബ്രറി", libraryShort: "ലൈബ്രറി" },
    account: "അക്കൗണ്ടും ക്രമീകരണങ്ങളും",
    skipToContent: "ഉള്ളടക്കത്തിലേക്ക് പോകുക",
    footer: {
      tagline: "ഉറവിടങ്ങൾ ഉദ്ധരിച്ച, പണ്ഡിതർ പരിശോധിച്ച ഇസ്‌ലാമിക ചരിത്രം മലയാളത്തിൽ.",
      eras: "കാലഘട്ടങ്ങൾ", maps: "ഭൂപടങ്ങൾ", paths: "പഠന പാതകൾ", calendar: "ഹിജ്റ കലണ്ടർ",
      sources: "ഞങ്ങളുടെ ഉറവിടങ്ങളും പരിശോധനാ രീതിയും", contact: "ബന്ധപ്പെടുക", settings: "ക്രമീകരണങ്ങൾ",
      donate: "സ്വദഖതുൽ ജാരിയ: സംഭാവന ചെയ്യുക", rights: "എല്ലാ അവകാശങ്ങളും നിക്ഷിപ്തം.",
      quickLinks: "ദ്രുത ലിങ്കുകൾ", resources: "അനുബന്ധ വിഭവങ്ങൾ", help: "വിവരങ്ങൾ",
    },
    states: { loading: "ലോഡ് ചെയ്യുന്നു…", emptyTitle: "ഒന്നും കണ്ടെത്തിയില്ല", errorTitle: "എന്തോ പിഴവ് സംഭവിച്ചു", retry: "വീണ്ടും ശ്രമിക്കുക" },
    common: { cancel: "റദ്ദാക്കുക", confirm: "സ്ഥിരീകരിക്കുക", save: "സേവ് ചെയ്യുക", delete: "ഇല്ലാതാക്കുക", search: "തിരയുക", close: "അടയ്ക്കുക" },
  },
  en: {
    appName: "Islamic History",
    nav: { label: "Main", home: "Home", chapters: "Chapters", topics: "Topics", search: "Search", library: "My Library", libraryShort: "Library" },
    account: "Account and settings",
    skipToContent: "Skip to content",
    footer: {
      tagline: "Islamic history in Malayalam — cited sources, scholar-reviewed.",
      eras: "Eras", maps: "Maps", paths: "Learning paths", calendar: "Hijri calendar",
      sources: "Our sources and review process", contact: "Contact", settings: "Settings",
      donate: "Sadaqah Jariyah: donate", rights: "All rights reserved.",
      quickLinks: "Quick links", resources: "Related resources", help: "Information",
    },
    states: { loading: "Loading…", emptyTitle: "Nothing found", errorTitle: "Something went wrong", retry: "Try again" },
    common: { cancel: "Cancel", confirm: "Confirm", save: "Save", delete: "Delete", search: "Search", close: "Close" },
  },
} as const;
export type Messages = (typeof messages)["ml"];
