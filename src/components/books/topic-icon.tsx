import { BookOpen, Coins, Crown, Feather, Globe, GraduationCap, HeartHandshake, Hourglass, Landmark, Route, Scale, ScrollText, Ship, Sunrise, Swords, UserRound, Users, Wheat, type LucideIcon } from "lucide-react";

// Decorative icon for a chapter sub-heading, chosen from words in the heading. First match wins; no match gets a scroll.
// Only the picture depends on this, so a heading written differently in the CMS still works.
const ICONS: [RegExp, LucideIcon][] = [
  [/പ്രപഞ്ചത്തിന്റെ സ്രഷ്ടാവ്/, ScrollText],
  [/പഠനത്തിന/, GraduationCap],
  [/നാവിക/, Ship],
  [/യുദ്ധ|ആക്രമണ|ജിഹാദ|സൈനിക|പ്രതിരോധ|ഏറ്റുമുട്ടൽ|വധം|രക്തസാക്ഷി/, Swords],
  [/ഹിജ്റ|യാത്ര|പ്രവേശനം|ഹജ്ജ്|പുറത്താക്കൽ/, Route],
  [/ഖുർആൻ|സുന്നത്ത്|സ്വിഹാഹു|ഗ്രന്ഥാലയ/, BookOpen],
  [/വിജ്ഞാന|വൈജ്ഞാനിക|ശാസ്ത്ര|സാഹിത്യ|വിവർത്തന|കടലാസ്|മദ്റസ|പണ്ഡിത|വിദ്യാഭ്യാസ/, Feather],
  [/പതനം|പതനത്തി|നാശം|അന്ത്യം|അവസാന|വിയോഗം/, Hourglass],
  [/മസ്ജിദ|നിർമാണ|കൊട്ടാര|ഖുബ്ബ|നഗര|മുഖദ്ദസ്|സ്ഥാപനം|നാഗരിക/, Landmark],
  [/നിയമ|നീതി|അവകാശ|പരിഷ്ക/, Scale],
  [/കുടുംബം$|സമൂഹ|സാഹോദര്യ|സാമൂഹിക|വനിത|സ്ത്രീ|ബഹുഭാര്യ/, Users],
  [/ആശുപത്രി|ക്ഷേമ/, HeartHandshake],
  [/സാമ്പത്തിക|വ്യാപാര|നാണയ|വ്യവസായ/, Coins],
  [/കൃഷി/, Wheat],
  [/ഖിലാഫത്ത|ഖലീഫ|സുൽത്താ|ഭരണ|സാമ്രാജ്യ|രാജവാഴ്ച|സാമാനി|വ്യവസ്ഥ/, Crown],
  [/\((റ|സ)\)|\(ഹി\.|ബിൻ |ഇബ്നു/, UserRound],
  [/തുടക്കം|പ്രവാചക|പ്രചാരണം/, Sunrise],
  [/പ്രപഞ്ച|ലോക|യൂറോപ്പ|അറേബ്യ/, Globe],
];

export function TopicIcon({ text, size = 20, className }: { text: string; size?: number; className?: string }) {
  const Icon = ICONS.find(([re]) => re.test(text))?.[1] ?? ScrollText;
  return <Icon size={size} strokeWidth={1.75} aria-hidden className={className} />;
}
