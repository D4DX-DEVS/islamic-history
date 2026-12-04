import { AlertTriangle, Info } from "lucide-react";
import type { EntityDef } from "@/server/cms/crud/types";

/** Honest status banner for an entity (e.g. notifications are stored but not delivered). */
export function EntityNotice({ def }: { def: EntityDef }) {
  if (!def.notice) return null;
  const warn = def.notice.tone === "warn";
  const Icon = warn ? AlertTriangle : Info;
  return (
    <p role={warn ? "alert" : "note"} className={`mb-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm font-semibold ${warn ? "border-amber bg-amber/20 text-brown" : "border-cream-300 bg-cream-100 text-brown"}`}>
      <Icon size={18} className="mt-0.5 shrink-0" aria-hidden />
      <span>{def.notice.text}</span>
    </p>
  );
}
