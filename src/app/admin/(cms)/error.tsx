"use client";
import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export default function CmsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div role="alert" className="mx-auto flex max-w-xl flex-col items-center gap-3 rounded-card border border-[#E4B0A6] bg-[#FBEAE6] p-10 text-center">
      <AlertTriangle size={36} className="text-[#9B2C1F]" aria-hidden />
      <h1 className="text-xl font-bold text-brown">This page failed to load</h1>
      <p className="text-sm">Your changes on this page may not have been saved. Try again, or return to the dashboard.</p>
      {error.digest && <p className="text-xs text-brown-600">Ref: {error.digest}</p>}
      <div className="flex gap-3">
        <button type="button" onClick={reset} className="inline-flex min-h-11 items-center rounded-xl bg-brown px-4 text-sm font-bold text-amber-soft hover:bg-brown-900">Try again</button>
        <Link href="/admin" className="inline-flex min-h-11 items-center rounded-xl border border-cream-400 px-4 text-sm font-bold text-brown hover:bg-cream-200">Dashboard</Link>
      </div>
    </div>
  );
}
