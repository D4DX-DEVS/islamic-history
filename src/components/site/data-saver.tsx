"use client";
import { createContext, useContext, useState, type ReactNode } from "react";
import { Image as ImageIcon, Map as MapIcon, Play } from "lucide-react";
import type { Locale } from "@/i18n/messages";

// The signed-in user's "Data saver" setting. Pages with pictures, videos, maps or downloads pass it to the component that
// shows them, which provides it to its own parts, so the server already leaves the media out. Without a provider it is off.
// Keep the provider out of the site layout: wrapped around whole pages it made React fail to hydrate now and then (error 418).
const DataSaver = createContext(false);
export const DataSaverProvider = ({ on, children }: { on: boolean; children: ReactNode }) => <DataSaver.Provider value={on}>{children}</DataSaver.Provider>;
export const useDataSaver = () => useContext(DataSaver);

const ICONS = { image: ImageIcon, video: Play, map: MapIcon };
const TEXT = {
  ml: { image: "ചിത്രം കാണിക്കുക", video: "വീഡിയോ കാണിക്കുക", map: "ഭൂപടം കാണിക്കുക", why: "ഡാറ്റ സേവർ ഓണാണ്" },
  en: { image: "Show image", video: "Show video", map: "Show map", why: "Data saver is on" },
} as const;

/** Shows its content straight away, or with data saver on, a button that loads it. `label` says what it is (the picture's description). */
export function LoadOnRequest({ kind, label, locale, children }: { kind: keyof typeof ICONS; label?: string; locale: Locale; children: ReactNode }) {
  const saver = useDataSaver();
  const [asked, setAsked] = useState(false);
  if (!saver || asked) return children;
  const t = TEXT[locale];
  const Icon = ICONS[kind];
  return (
    <button type="button" onClick={() => setAsked(true)} className="flex min-h-[120px] w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-cream-400 bg-cream-50 p-4 text-center text-base leading-normal text-brown hover:bg-cream-200 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber">
      <Icon size={26} aria-hidden className="text-brown-500" />
      <span className="font-bold">{t[kind]}</span>
      {label && <span className="text-sm">{label}</span>}
      <span className="text-xs text-brown-600">{t.why}</span>
    </button>
  );
}
