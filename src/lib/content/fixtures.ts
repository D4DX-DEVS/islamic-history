// DEMO CONTENT — structural sample only. NOT verified history. Dates are limited to widely-known ones;
// article bodies are placeholder text; no Hadith are quoted; only the Basmala (Quran 1:1) is used as an Arabic sample.
// Replaced by database content in Step 5. Every article is flagged `demo: true` and the UI labels it.
import type { Article, Dynasty, Era, GlossaryTerm, HistEvent, HistMap, LearningPath, Person, Place, Quiz, Topic, Banner } from "./types";

const DEMO_TXT = {
  ml: "ഇത് മാതൃകാ ഉള്ളടക്കമാണ് (DEMO). ഇവിടെ യഥാർത്ഥ ലേഖന വാചകം പണ്ഡിത പരിശോധനയ്ക്ക് ശേഷം ചേർക്കും; ഇത് പരിശോധിച്ച ചരിത്രമല്ല.",
  en: "This is DEMO placeholder text. Real article text will be added after scholarly review; it is not verified history.",
};

const E = (order: number, slug: string, ml: string, en: string, extra: Partial<Era> = {}): Era => ({
  slug, order, name: { ml, en }, intro: { ml: `${ml} — കാലഘട്ടത്തിന്റെ ആമുഖം (DEMO).`, en: `${en} — era introduction (DEMO).` }, articleCount: 0, ...extra,
});

export const eras: Era[] = [
  E(1, "pre-islamic-arabia", "പ്രീ-ഇസ്‌ലാമിക് അറേബ്യ", "Pre-Islamic Arabia"),
  E(2, "prophets", "പ്രവാചകന്മാരുടെ കഥകൾ", "Stories of the Prophets"),
  E(3, "seerah", "സീറത്ത്: നബി ﷺ യുടെ ജീവിതം", "Seerah: Life of the Prophet ﷺ", { endHijri: 11, endGreg: 632, featured: true }),
  E(4, "sahaba", "സ്വഹാബികളും ആദ്യകാല മുസ്‌ലിംകളും", "The Sahaba and early Muslims"),
  E(5, "rashidun", "ഖുലഫാഉർറാഷിദൂൻ", "Khulafa al-Rashidun", { startHijri: 11, endHijri: 40, startGreg: 632, endGreg: 661, featured: true }),
  E(6, "umayyad", "ഉമവി ഖിലാഫത്ത്", "Umayyad Caliphate", { startHijri: 41, endHijri: 132, startGreg: 661, endGreg: 750 }),
  E(7, "abbasid", "അബ്ബാസി ഖിലാഫത്ത്", "Abbasid Caliphate", { startHijri: 132, endHijri: 656, startGreg: 750, endGreg: 1258 }),
  E(8, "andalus", "അൽ-അൻദലുസ്", "Al-Andalus"),
  E(9, "fatimid-ayyubid-mamluk", "ഫാത്വിമി, അയ്യൂബി, മംലൂക്", "Fatimids, Ayyubids and Mamluks"),
  E(10, "ottoman", "ഉസ്മാനി സാമ്രാജ്യം", "Ottoman Empire"),
  E(11, "south-asia", "ദക്ഷിണേഷ്യയിലെ ഇസ്‌ലാം", "Islam in South Asia"),
  E(12, "kerala", "കേരളത്തിലെ ഇസ്‌ലാം", "Islam in Kerala", { featured: true }),
  E(13, "africa-sea", "ആഫ്രിക്കയിലും തെക്കുകിഴക്കൻ ഏഷ്യയിലും", "Islam in Africa and Southeast Asia"),
  E(14, "modern", "ആധുനിക കാലം", "Modern era"),
  E(15, "civilisation", "ഇസ്‌ലാമിക നാഗരികത", "Islamic civilisation"),
];

export const topics: Topic[] = [
  { slug: "makkan-period", eraSlug: "seerah", name: { ml: "മക്കാ കാലഘട്ടം", en: "The Makkan period" } },
  { slug: "madinan-period", eraSlug: "seerah", name: { ml: "മദീനാ കാലഘട്ടം", en: "The Madinan period" } },
  { slug: "conquests", eraSlug: "rashidun", name: { ml: "വിജയങ്ങൾ", en: "Conquests" } },
  { slug: "early-kerala", eraSlug: "kerala", name: { ml: "ആദ്യകാല കേരളം", en: "Early Kerala" } },
];

const A = (slug: string, eraSlug: string, order: number, ml: string, en: string, o: Partial<Article> = {}): Article => ({
  slug, eraSlug, order, title: { ml, en }, summary: DEMO_TXT,
  keyPoints: [DEMO_TXT, DEMO_TXT, DEMO_TXT],
  body: [
    { id: "b1", type: "heading", level: 2, text: { ml: "1. പശ്ചാത്തലം", en: "1. Background" } },
    { id: "b2", type: "paragraph", text: DEMO_TXT },
    { id: "b3", type: "quran", arabic: "بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ", translation: { ml: "(DEMO) ഖുർആൻ ഉദ്ധരണി മാതൃക", en: "(DEMO) Sample Quran block" }, ref: "1:1" },
    { id: "b4", type: "heading", level: 2, text: { ml: "2. സംഭവങ്ങൾ", en: "2. Events" } },
    { id: "b5", type: "paragraph", text: DEMO_TXT },
  ],
  readingMinutes: 7, publishedAt: "2026-11-20", references: [], personSlugs: [], eventSlugs: [], placeSlugs: [], glossarySlugs: ["hijra"], demo: true, ...o,
});

export const articles: Article[] = [
  A("hijra-to-madinah", "seerah", 1, "മദീനയിലേക്കുള്ള ഹിജ്റ", "The Hijra to Madinah", { topicSlug: "madinan-period", eventSlugs: ["hijra"], placeSlugs: ["makkah", "madinah"], quizSlug: "hijra-quiz", dailyStory: true, readingMinutes: 6 }),
  A("battle-of-badr", "seerah", 2, "ബദ്ർ യുദ്ധം", "The Battle of Badr", { topicSlug: "madinan-period", eventSlugs: ["badr"], placeSlugs: ["badr"], readingMinutes: 8 }),
  A("hudaybiyyah", "seerah", 3, "ഹുദൈബിയ്യ സന്ധി", "The Treaty of Hudaybiyyah", { topicSlug: "madinan-period", eventSlugs: ["hudaybiyyah"], readingMinutes: 5 }),
  A("umar-caliphate", "rashidun", 1, "ഉമർ (റ)യുടെ ഖിലാഫത്ത്", "The caliphate of Umar (RA)", { topicSlug: "conquests", personSlugs: ["umar"], readingMinutes: 12 }),
  A("khalid-sword-of-allah", "rashidun", 2, "ഖാലിദ് (റ): സൈഫുല്ലാഹ്", "Khalid (RA): Sword of Allah", { topicSlug: "conquests", personSlugs: ["khalid"], eventSlugs: ["yarmouk"], readingMinutes: 7 }),
  A("kerala-arrival", "kerala", 1, "കേരളത്തിൽ ഇസ്‌ലാമിന്റെ ആഗമനം", "The arrival of Islam in Kerala", { topicSlug: "early-kerala", personSlugs: ["malik-dinar"], readingMinutes: 9 }),
];
for (const e of eras) e.articleCount = articles.filter((a) => a.eraSlug === e.slug).length;

export const people: Person[] = [
  { slug: "umar", name: { ml: "ഉമർ ഇബ്നുൽ ഖത്താബ് (റ)", en: "Umar ibn al-Khattab (RA)" }, nameAr: "عمر بن الخطاب", alternateNames: ["Umar", "Omar", "ഉമർ"], kunya: "അബൂ ഹഫ്സ്", category: "CALIPH", deathHijri: 23, deathGreg: 644, role: { ml: "രണ്ടാം ഖലീഫ", en: "Second caliph" }, bio: DEMO_TXT, relations: [], teacherSlugs: [], studentSlugs: [], eventSlugs: [], articleSlugs: ["umar-caliphate"], placeSlugs: ["madinah"] },
  { slug: "abu-bakr", name: { ml: "അബൂബക്ർ സിദ്ദീഖ് (റ)", en: "Abu Bakr al-Siddiq (RA)" }, nameAr: "أبو بكر الصديق", alternateNames: ["Abu Bakr", "Abubakar", "അബൂബക്കർ"], category: "CALIPH", deathHijri: 13, deathGreg: 634, role: { ml: "ഒന്നാം ഖലീഫ", en: "First caliph" }, bio: DEMO_TXT, relations: [], teacherSlugs: [], studentSlugs: [], eventSlugs: [], articleSlugs: [], placeSlugs: ["madinah"] },
  { slug: "khalid", name: { ml: "ഖാലിദ് ഇബ്നുൽ വലീദ് (റ)", en: "Khalid ibn al-Walid (RA)" }, nameAr: "خالد بن الوليد", alternateNames: ["Khalid", "Khaled", "Khalid bin Walid", "ഖാലിദ്"], category: "SAHABA", deathHijri: 21, deathGreg: 642, role: { ml: "സ്വഹാബി, സേനാനായകൻ", en: "Companion, military commander" }, bio: DEMO_TXT, relations: [], teacherSlugs: [], studentSlugs: [], eventSlugs: ["yarmouk"], articleSlugs: ["khalid-sword-of-allah"], placeSlugs: [] },
  { slug: "uthman", name: { ml: "ഉസ്മാൻ (റ)", en: "Uthman ibn Affan (RA)" }, nameAr: "عثمان بن عفان", alternateNames: ["Uthman", "Usman", "Osman", "Uthmaan", "ഉഥ്മാൻ", "ഉസ്മാൻ"], category: "CALIPH", role: { ml: "മൂന്നാം ഖലീഫ", en: "Third caliph" }, bio: DEMO_TXT, relations: [], teacherSlugs: [], studentSlugs: [], eventSlugs: [], articleSlugs: [], placeSlugs: [] },
  { slug: "malik-dinar", name: { ml: "മാലിക് ദീനാർ", en: "Malik Dinar" }, alternateNames: ["Malik Deenar", "Malik ibn Dinar"], category: "KERALA_FIGURE", role: { ml: "കേരള ഇസ്‌ലാമിക ചരിത്ര പാരമ്പര്യത്തിലെ വ്യക്തി (DEMO — ചരിത്രപരമായ അഭിപ്രായ വ്യത്യാസങ്ങൾ ലേഖനത്തിൽ രേഖപ്പെടുത്തും)", en: "Figure in Kerala's Islamic history tradition (DEMO — scholarly disagreements to be documented in the article)" }, bio: DEMO_TXT, relations: [], teacherSlugs: [], studentSlugs: [], eventSlugs: [], articleSlugs: ["kerala-arrival"], placeSlugs: [] },
];

export const events: HistEvent[] = [
  { slug: "hijra", eraSlug: "seerah", name: { ml: "ഹിജ്റ", en: "The Hijra" }, type: "MIGRATION", yearHijri: 1, yearGreg: 622, placeSlug: "madinah", description: DEMO_TXT, personSlugs: [], articleSlugs: ["hijra-to-madinah"], inTimeline: true },
  { slug: "badr", eraSlug: "seerah", name: { ml: "ബദ്ർ യുദ്ധം", en: "Battle of Badr" }, type: "BATTLE", yearHijri: 2, hijriMonth: 9, hijriDay: 17, yearGreg: 624, placeSlug: "badr", description: DEMO_TXT, causes: DEMO_TXT, outcome: DEMO_TXT, significance: DEMO_TXT, personSlugs: [], articleSlugs: ["battle-of-badr"], inTimeline: true },
  { slug: "hudaybiyyah", eraSlug: "seerah", name: { ml: "ഹുദൈബിയ്യ സന്ധി", en: "Treaty of Hudaybiyyah" }, type: "TREATY", yearHijri: 6, yearGreg: 628, description: DEMO_TXT, personSlugs: [], articleSlugs: ["hudaybiyyah"], inTimeline: true },
  { slug: "makkah-conquest", eraSlug: "seerah", name: { ml: "മക്കാ വിജയം", en: "Conquest of Makkah" }, type: "CONQUEST", yearHijri: 8, yearGreg: 630, placeSlug: "makkah", description: DEMO_TXT, personSlugs: [], articleSlugs: [], inTimeline: true },
  { slug: "yarmouk", eraSlug: "rashidun", name: { ml: "യർമൂക്ക് യുദ്ധം", en: "Battle of Yarmouk" }, type: "BATTLE", region: "Sham", yearHijri: 15, yearGreg: 636, description: DEMO_TXT, personSlugs: ["khalid"], articleSlugs: ["khalid-sword-of-allah"], inTimeline: true },
];

export const places: Place[] = [
  { slug: "makkah", name: { ml: "മക്ക", en: "Makkah" }, nameAr: "مكة المكرمة", region: "Hijaz", lat: 21.4225, lng: 39.8262, description: DEMO_TXT, eventSlugs: ["makkah-conquest"], personSlugs: [] },
  { slug: "madinah", name: { ml: "മദീന", en: "Madinah" }, nameAr: "المدينة المنورة", region: "Hijaz", lat: 24.4672, lng: 39.6111, description: DEMO_TXT, eventSlugs: ["hijra"], personSlugs: ["umar", "abu-bakr"] },
  { slug: "badr", name: { ml: "ബദ്ർ", en: "Badr" }, nameAr: "بدر", region: "Hijaz", lat: 23.7333, lng: 38.7833, description: DEMO_TXT, eventSlugs: ["badr"], personSlugs: [] },
];

export const dynasties: Dynasty[] = [
  { slug: "umayyad", eraSlug: "umayyad", name: { ml: "ഉമവി", en: "Umayyad" }, startHijri: 41, endHijri: 132, capital: "Damascus", description: DEMO_TXT, rulerSlugs: [] },
  { slug: "abbasid", eraSlug: "abbasid", name: { ml: "അബ്ബാസി", en: "Abbasid" }, startHijri: 132, endHijri: 656, capital: "Baghdad", description: DEMO_TXT, rulerSlugs: [] },
];

export const glossary: GlossaryTerm[] = [
  { slug: "hijra", term: { ml: "ഹിജ്റ", en: "Hijra" }, termAr: "هجرة", short: { ml: "മക്കയിൽ നിന്ന് മദീനയിലേക്കുള്ള പലായനം.", en: "The migration from Makkah to Madinah." }, articleSlugs: ["hijra-to-madinah"] },
  { slug: "khalifa", term: { ml: "ഖലീഫ", en: "Caliph" }, termAr: "خليفة", short: { ml: "മുസ്‌ലിം സമുദായത്തിന്റെ നേതാവ്.", en: "Leader of the Muslim community." }, articleSlugs: ["umar-caliphate"] },
  { slug: "seerah", term: { ml: "സീറത്ത്", en: "Seerah" }, termAr: "سيرة", short: { ml: "നബി ﷺ യുടെ ജീവചരിത്രം.", en: "The biography of the Prophet ﷺ." }, articleSlugs: [] },
  { slug: "sahaba", term: { ml: "സ്വഹാബി", en: "Sahabi" }, termAr: "صحابي", short: { ml: "നബി ﷺ യെ കണ്ടുമുട്ടി വിശ്വസിച്ച വ്യക്തി.", en: "A person who met the Prophet ﷺ and believed in him." }, articleSlugs: [] },
];

export const maps: HistMap[] = [
  { slug: "hijaz", eraSlug: "seerah", name: { ml: "ഹിജാസ്: മക്കയും മദീനയും", en: "Hijaz: Makkah and Madinah" }, centerLat: 23.2, centerLng: 39.3, zoom: 6,
    pins: [
      { placeSlug: "makkah", label: { ml: "മക്ക", en: "Makkah" }, lat: 21.4225, lng: 39.8262 },
      { placeSlug: "madinah", eventSlug: "hijra", label: { ml: "മദീന", en: "Madinah" }, lat: 24.4672, lng: 39.6111 },
      { placeSlug: "badr", eventSlug: "badr", label: { ml: "ബദ്ർ", en: "Badr" }, lat: 23.7333, lng: 38.7833 },
    ],
    routes: [] },
];

export const quizzes: Quiz[] = [
  { slug: "hijra-quiz", title: { ml: "ഹിജ്റ ക്വിസ് (DEMO)", en: "Hijra quiz (DEMO)" }, articleSlug: "hijra-to-madinah", questions: [
    { id: "q1", type: "MCQ", prompt: { ml: "ഹിജ്റ ഏത് നഗരത്തിലേക്കായിരുന്നു?", en: "To which city was the Hijra?" }, options: [{ id: "a", text: { ml: "മദീന", en: "Madinah" } }, { id: "b", text: { ml: "ബദ്ർ", en: "Badr" } }, { id: "c", text: { ml: "ദമസ്കസ്", en: "Damascus" } }], correct: "a", explanation: { ml: "മക്കയിൽ നിന്ന് മദീനയിലേക്കായിരുന്നു ഹിജ്റ.", en: "The Hijra was from Makkah to Madinah." }, articleSlug: "hijra-to-madinah" },
    { id: "q2", type: "TRUE_FALSE", prompt: { ml: "ഹിജ്റ വർഷം 1 ആണ് ഹിജ്റ കലണ്ടറിന്റെ തുടക്കം.", en: "Year 1 AH starts the Hijri calendar." }, correct: true, explanation: { ml: "ഹിജ്റ കലണ്ടർ ആരംഭിക്കുന്നത് ഹിജ്റ വർഷം 1 മുതലാണ്.", en: "The Hijri calendar begins at 1 AH." } },
    { id: "q3", type: "MATCH_PAIRS", prompt: { ml: "സംഭവവും ഹിജ്റ വർഷവും ചേർത്ത് എഴുതുക", en: "Match the event to its Hijri year" }, pairs: [{ left: { ml: "ബദ്ർ യുദ്ധം", en: "Badr" }, right: { ml: "2 ഹി", en: "2 AH" } }, { left: { ml: "ഹുദൈബിയ്യ", en: "Hudaybiyyah" }, right: { ml: "6 ഹി", en: "6 AH" } }, { left: { ml: "മക്കാ വിജയം", en: "Makkah conquest" }, right: { ml: "8 ഹി", en: "8 AH" } }], explanation: { ml: "ബദ്ർ 2, ഹുദൈബിയ്യ 6, മക്കാ വിജയം 8.", en: "Badr 2, Hudaybiyyah 6, Makkah 8." } },
    { id: "q4", type: "ORDER_EVENTS", prompt: { ml: "കാലക്രമത്തിൽ ക്രമീകരിക്കുക", en: "Put in chronological order" }, items: [{ ml: "ഹിജ്റ", en: "Hijra" }, { ml: "ബദ്ർ യുദ്ധം", en: "Badr" }, { ml: "ഹുദൈബിയ്യ സന്ധി", en: "Hudaybiyyah" }, { ml: "മക്കാ വിജയം", en: "Makkah conquest" }], explanation: { ml: "1 ഹി → 2 ഹി → 6 ഹി → 8 ഹി.", en: "1 → 2 → 6 → 8 AH." } },
  ] },
];

export const paths: LearningPath[] = [
  { slug: "seerah-demo", title: { ml: "സീറത്ത്: ആദ്യ പാഠങ്ങൾ (DEMO)", en: "Seerah: first lessons (DEMO)" }, description: DEMO_TXT, itemCount: 4, certificate: false, featured: true,
    items: [{ kind: "article", slug: "hijra-to-madinah" }, { kind: "quiz", slug: "hijra-quiz" }, { kind: "article", slug: "battle-of-badr" }, { kind: "article", slug: "hudaybiyyah" }] },
];

export const banners: Banner[] = [];
