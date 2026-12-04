"use client";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { L10nField } from "./l10n-field";
import { useEditor, type LangDoc } from "./editor-types";

/** Title, summary and 3–5 key points for both languages (ML first). */
export function LangFields({ ml, en, onMl, onEn }: { ml: LangDoc; en: LangDoc; onMl: (p: Partial<LangDoc>) => void; onEn: (p: Partial<LangDoc>) => void }) {
  const { lock } = useEditor();
  const kpCount = Math.max(ml.keyPoints.length, en.keyPoints.length);
  const setKp = (lang: "ml" | "en", i: number, v: string) => {
    const cur = lang === "ml" ? ml : en;
    const next = [...cur.keyPoints];
    while (next.length <= i) next.push("");
    next[i] = v;
    (lang === "ml" ? onMl : onEn)({ keyPoints: next });
  };
  const pad = (l: LangDoc, n: number) => Array.from({ length: n }, (_, i) => l.keyPoints[i] ?? "");

  return (
    <div className="flex flex-col gap-4 rounded-card border border-cream-300 bg-cream-50 p-4">
      <L10nField label="Title" single formatting={false} value={{ ml: ml.title, en: en.title }} onChange={(v) => { onMl({ title: v.ml }); onEn({ title: v.en }); }} />
      <L10nField label="Summary" rows={3} formatting={false} value={{ ml: ml.summary, en: en.summary }} onChange={(v) => { onMl({ summary: v.ml }); onEn({ summary: v.en }); }} />
      <fieldset>
        <legend className="mb-1 flex items-center gap-2 text-sm font-semibold">Key points (3–5 per language)
          <Badge tone={kpCount >= 3 && kpCount <= 5 ? "success" : "amber"}>{kpCount} of 3–5</Badge>
        </legend>
        <div className="flex flex-col gap-2">
          {Array.from({ length: kpCount }, (_, i) => (
            <div key={i} className="flex items-start gap-2">
              <div className="grid min-w-0 flex-1 gap-2 md:grid-cols-2">
                <Input lang="ml" aria-label={`Key point ${i + 1} (Malayalam)`} value={pad(ml, kpCount)[i]} disabled={lock.ml} maxLength={500} onChange={(e) => setKp("ml", i, e.target.value)} />
                <Input lang="en" aria-label={`Key point ${i + 1} (English)`} value={pad(en, kpCount)[i]} disabled={lock.en} maxLength={500} onChange={(e) => setKp("en", i, e.target.value)} />
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove key point ${i + 1}`} disabled={lock.structure}
                onClick={() => { onMl({ keyPoints: pad(ml, kpCount).filter((_, j) => j !== i) }); onEn({ keyPoints: pad(en, kpCount).filter((_, j) => j !== i) }); }}><Trash2 size={16} aria-hidden /></Button>
            </div>
          ))}
          <div><Button type="button" variant="ghost" size="sm" disabled={lock.structure || kpCount >= 5} onClick={() => { onMl({ keyPoints: pad(ml, kpCount + 1) }); onEn({ keyPoints: pad(en, kpCount + 1) }); }}><Plus size={14} aria-hidden />Add key point</Button></div>
        </div>
      </fieldset>
    </div>
  );
}
