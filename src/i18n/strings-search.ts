// Search v2 strings (Step 8). Malayalam primary.
const en = {
  hint: "Type a name in Malayalam, English, Manglish or Arabic (for example khalid, ഖാലിദ്, خالد), or a year (1498, 1 AH to 11 AH).",
  yearNote: "Year search: a number of 1000 or more is read as CE; a smaller number is read as AH. Add AH or CE to override (for example \"622 CE\"). Ranges: \"1 AH to 11 AH\" or \"1-11 AH\".",
  yearBanner: (range: string) => `Showing events from ${range}`,
  yearBannerHint: (inferred: boolean): string => (inferred ? "The calendar was guessed with the rule above. Add AH or CE to change it." : "Articles linked to these events, or from overlapping eras, are listed below them."),
  didYouMean: "Did you mean",
  recent: "Recent searches",
  recentEmpty: "Your recent searches appear here. They are kept only in this browser and never sent to our servers.",
  recentClear: "Clear recent searches",
  popular: "Popular searches",
  yearEmptyTitle: "No events found for this period",
  yearEmptyHint: "The library has no event recorded in that range yet. Try a wider range.",
  // Home search box: list shown when a search matches more than one page.
  chooseHint: "Choose the one you mean.",
  seeAll: "See all results",
};
const ml: typeof en = {
  hint: "മലയാളം, ഇംഗ്ലീഷ്, മംഗ്ലീഷ് അല്ലെങ്കിൽ അറബിയിൽ പേര് നൽകുക (ഉദാ: khalid, ഖാലിദ്, خالد), അല്ലെങ്കിൽ വർഷം (1498, 1 ഹി മുതൽ 11 ഹി വരെ).",
  yearNote: "വർഷം തിരയൽ: 1000 അല്ലെങ്കിൽ അതിൽ കൂടിയ സംഖ്യ ക്രി.വ. (CE) ആയും, ചെറിയ സംഖ്യ ഹിജ്റ (AH) ആയും കണക്കാക്കും. മാറ്റാൻ AH അല്ലെങ്കിൽ CE ചേർക്കുക (ഉദാ: \"622 CE\"). ശ്രേണി: \"1 AH to 11 AH\" അല്ലെങ്കിൽ \"1-11 AH\".",
  yearBanner: (range) => `${range} കാലത്തെ സംഭവങ്ങൾ കാണിക്കുന്നു`,
  yearBannerHint: (inferred): string => (inferred ? "മുകളിലെ നിയമം അനുസരിച്ചാണ് കലണ്ടർ ഊഹിച്ചത്. മാറ്റാൻ AH അല്ലെങ്കിൽ CE ചേർക്കുക." : "ഈ സംഭവങ്ങളുമായി ബന്ധപ്പെട്ടതോ ഇതേ കാലഘട്ടത്തിലുള്ളതോ ആയ ലേഖനങ്ങൾ താഴെ നൽകിയിരിക്കുന്നു."),
  didYouMean: "ഉദ്ദേശിച്ചത്",
  recent: "സമീപകാല തിരയലുകൾ",
  recentEmpty: "നിങ്ങളുടെ സമീപകാല തിരയലുകൾ ഇവിടെ കാണാം. അവ ഈ ബ്രൗസറിൽ മാത്രം സൂക്ഷിക്കുന്നു, സെർവറിലേക്ക് അയക്കില്ല.",
  recentClear: "സമീപകാല തിരയലുകൾ മായ്ക്കുക",
  popular: "പ്രചാരത്തിലുള്ള തിരയലുകൾ",
  yearEmptyTitle: "ഈ കാലയളവിൽ സംഭവങ്ങളൊന്നും കണ്ടെത്തിയില്ല",
  yearEmptyHint: "ആ ശ്രേണിയിൽ ഇതുവരെ സംഭവങ്ങളൊന്നും രേഖപ്പെടുത്തിയിട്ടില്ല. വിശാലമായ ശ്രേണി പരീക്ഷിക്കുക.",
  chooseHint: "ഉദ്ദേശിച്ചത് തിരഞ്ഞെടുക്കുക.",
  seeAll: "എല്ലാ ഫലങ്ങളും കാണുക",
};
export const SS = { en, ml };
export type SearchStrings = typeof en;
