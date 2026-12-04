"use client";
import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { S } from "@/i18n/strings-offline";
import type { Locale } from "@/i18n/messages";

export function useOnline(): boolean {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const sync = () => setOn(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => { window.removeEventListener("online", sync); window.removeEventListener("offline", sync); };
  }, []);
  return on;
}

/** Visible only while navigator.onLine is false. Note: onLine=true does not prove the server is reachable. */
export function OnlineBadge({ locale }: { locale: Locale }) {
  const on = useOnline();
  if (on) return null;
  const s = S[locale];
  return (
    <div role="status" className="fixed start-3 top-3 z-50 inline-flex min-h-11 items-center gap-2 rounded-full bg-brown px-4 text-sm font-bold text-amber-soft shadow-lg">
      <WifiOff size={16} aria-hidden /> {s.offlineBadge}
    </div>
  );
}
