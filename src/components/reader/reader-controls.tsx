"use client";
import { Minus, Plus } from "lucide-react";
import { S } from "@/i18n/strings-reader";
import type { Locale } from "@/i18n/messages";
import { FONT_SIZES, type MlFont, type ReaderSettings, type ReaderTheme } from "@/lib/reader-settings";
import { cn } from "@/lib/utils";

const seg = (on: boolean) =>
  cn(
    "min-h-11 min-w-11 rounded-xl border px-3 text-sm font-bold border-[color:var(--line)]",
    on ? "bg-[color:var(--brand)] text-[color:var(--bg)]" : "bg-transparent text-[color:var(--ink)] hover:bg-amber/20",
  );

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <span className="text-sm font-bold">{label}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/** Theme / size / spacing / Malayalam font (FR-71, FR-72). */
export function ReaderControls({ settings, onChange, locale, id }: { settings: ReaderSettings; onChange: (p: Partial<ReaderSettings>) => void; locale: Locale; id: string }) {
  const s = S[locale].reader;
  const themes: [ReaderTheme, string][] = [["light", s.light], ["sepia", s.sepia], ["dark", s.dark]];
  const lines: [number, string][] = [[0, s.tight], [1, s.normal], [2, s.loose]];
  const fonts: [MlFont, string][] = [["serif", s.fontSerif], ["anek", s.fontAnek]];
  const last = FONT_SIZES.length - 1;
  return (
    <div id={id} role="region" aria-label={s.controls} className="grid gap-5 rounded-2xl border border-[color:var(--line)] bg-[color:var(--card)] p-5 sm:grid-cols-2 lg:grid-cols-4">
      <Group label={s.theme}>
        {themes.map(([k, label]) => (
          <button key={k} type="button" aria-pressed={settings.theme === k} className={seg(settings.theme === k)} onClick={() => onChange({ theme: k })}>{label}</button>
        ))}
      </Group>
      <Group label={s.fontSize}>
        <button type="button" aria-label={s.smaller} disabled={settings.fontStep === 0} className={cn(seg(false), "grid place-items-center disabled:opacity-40")} onClick={() => onChange({ fontStep: settings.fontStep - 1 })}><Minus size={18} aria-hidden /></button>
        <span className="grid min-h-11 min-w-20 place-items-center text-sm font-semibold" aria-live="polite">{s.step} {settings.fontStep + 1}/{last + 1} · {FONT_SIZES[settings.fontStep]}px</span>
        <button type="button" aria-label={s.larger} disabled={settings.fontStep === last} className={cn(seg(false), "grid place-items-center disabled:opacity-40")} onClick={() => onChange({ fontStep: settings.fontStep + 1 })}><Plus size={18} aria-hidden /></button>
      </Group>
      <Group label={s.lineSpacing}>
        {lines.map(([k, label]) => (
          <button key={k} type="button" aria-pressed={settings.lineStep === k} className={seg(settings.lineStep === k)} onClick={() => onChange({ lineStep: k })}>{label}</button>
        ))}
      </Group>
      <Group label={s.mlFont}>
        {fonts.map(([k, label]) => (
          <button key={k} type="button" aria-pressed={settings.mlFont === k} className={seg(settings.mlFont === k)} onClick={() => onChange({ mlFont: k })}>{label}</button>
        ))}
      </Group>
    </div>
  );
}
