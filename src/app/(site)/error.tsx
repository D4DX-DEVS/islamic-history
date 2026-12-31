"use client";
import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";

// Segment error boundary for the public site. Static Malayalam text (an error boundary cannot rely on server i18n helpers).
export default function SiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error); // server-side details are never shown to users; the digest links the log entry
  }, [error]);
  return (
    <div role="alert" className="mx-auto flex max-w-[640px] flex-col items-center gap-4 py-20 text-center">
      <AlertTriangle size={44} className="text-[color:var(--danger)]" aria-hidden />
      <h1 className="font-head text-[color:var(--heading)] text-3xl">എന്തോ പിഴവ് സംഭവിച്ചു</h1>
      <p className="text-brown-600">പേജ് ലോഡ് ചെയ്യാൻ കഴിഞ്ഞില്ല. വീണ്ടും ശ്രമിക്കുക.</p>
      {error.digest && <p className="font-ui text-xs text-brown-600">Ref: {error.digest}</p>}
      <div className="flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="inline-flex min-h-12 items-center rounded-xl bg-brown px-5 font-bold text-amber-soft hover:bg-brown-900">വീണ്ടും ശ്രമിക്കുക</button>
        <Link href="/" className="inline-flex min-h-12 items-center rounded-xl border-2 border-brown bg-brown px-5 font-bold text-amber-soft hover:bg-brown-900">ഹോം</Link>
      </div>
    </div>
  );
}
