"use client";
import { useState } from "react";
import { Copy, Download } from "lucide-react";
import { A } from "@/i18n/strings-admin";

const t = A.en.login;

export function CopyButton({ text, label = t.copy }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          /* clipboard unavailable: user can still select the text */
        }
      }}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-brown/30 px-3.5 text-sm font-semibold text-brown hover:bg-cream-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
    >
      <Copy size={15} aria-hidden />
      <span aria-live="polite">{done ? t.copied : label}</span>
    </button>
  );
}

/** Shows the one-time recovery codes; the parent only advances after the checkbox is ticked. */
export function RecoveryCodes({ codes, onContinue }: { codes: string[]; onContinue: () => void }) {
  const [saved, setSaved] = useState(false);
  const all = codes.join("\n");
  const download = () => {
    const url = URL.createObjectURL(new Blob([`Islamic History CMS recovery codes\n\n${all}\n`], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "cms-recovery-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="space-y-4">
      <h1 className="font-head text-2xl font-bold text-brown">{t.recoveryTitle}</h1>
      <p role="alert" className="rounded-xl border border-amber bg-amber/20 px-3.5 py-2.5 text-sm text-brown">{t.recoveryWarn}</p>
      <ul className="grid grid-cols-2 gap-2 rounded-xl bg-cream-100 p-3 font-mono text-[15px] text-ink">
        {codes.map((c) => <li key={c} className="select-all">{c}</li>)}
      </ul>
      <div className="flex flex-wrap gap-2">
        <CopyButton text={all} label={t.copyAll} />
        <button
          type="button"
          onClick={download}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-brown/30 px-3.5 text-sm font-semibold text-brown hover:bg-cream-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
        >
          <Download size={15} aria-hidden />{t.download}
        </button>
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-brown">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="h-5 w-5 accent-brown" />
        {t.saved}
      </label>
      <button
        type="button"
        disabled={!saved}
        onClick={onContinue}
        className="min-h-11 w-full rounded-xl bg-brown px-4 font-bold text-amber-soft disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
      >
        {t.afterSaved}
      </button>
    </div>
  );
}
