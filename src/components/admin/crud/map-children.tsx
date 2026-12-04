"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/toaster";
import { deleteMapChildAction, saveMapChildAction } from "@/server/actions/cms-crud";
import { markerFields, routeFields } from "@/server/cms/crud/entities";
import { emptyValues } from "@/server/cms/crud/values";
import type { MarkerRow, RouteRow } from "@/server/cms/crud/children";
import type { Opt } from "@/server/cms/crud/types";
import { FieldsForm } from "./fields-form";

type Op = "marker" | "route";
const s = (v: unknown) => (v == null ? "" : String(v));

/** Nested editors for MapMarker and MapRoute (FR-98). Markers can link to an event and/or a place. */
export function MapChildren({ mapId, markers, routes, events, places, canEdit }: {
  mapId: string; markers: MarkerRow[]; routes: RouteRow[]; events: Opt[]; places: Opt[]; canEdit: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = React.useState<{ op: Op; id: string | null } | null>(null);
  const [del, setDel] = React.useState<{ op: Op; id: string; label: string } | null>(null);
  const options = { eventId: events, placeId: places };
  const initial = () => {
    if (!editing) return {};
    if (editing.op === "marker") {
      const m = markers.find((x) => x.id === editing.id);
      return m ? { labelMl: m.labelMl, labelEn: s(m.labelEn), lat: s(m.lat), lng: s(m.lng), eventId: s(m.eventId), placeId: s(m.placeId) } : emptyValues(markerFields);
    }
    const r = routes.find((x) => x.id === editing.id);
    return r ? { nameMl: r.nameMl, nameEn: s(r.nameEn), kind: r.kind, path: JSON.stringify(r.path) } : emptyValues(routeFields);
  };
  const row = (op: Op, id: string, title: string, sub: string) => (
    <li key={id} className="flex items-center justify-between gap-3 border-b border-cream-300/70 py-2 last:border-0">
      <span className="min-w-0 text-sm"><b className="font-ml">{title}</b><span className="ml-2 text-brown-600">{sub}</span></span>
      {canEdit && (
        <span className="flex shrink-0">
          <Button type="button" variant="ghost" size="icon" onClick={() => setEditing({ op, id })} aria-label={`Edit ${title}`}><Pencil size={16} /></Button>
          <Button type="button" variant="ghost" size="icon" onClick={() => setDel({ op, id, label: title })} aria-label={`Delete ${title}`}><Trash2 size={16} /></Button>
        </span>
      )}
    </li>
  );
  const section = (op: Op, title: string, items: React.ReactNode, empty: string, count: number) => (
    <Card className="p-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-brown">{title} <span className="text-sm font-normal text-brown-600">({count})</span></h2>
        {canEdit && <Button type="button" size="sm" variant="ghost" onClick={() => setEditing({ op, id: null })}><Plus size={16} />Add {op}</Button>}
      </div>
      {count === 0 ? <p className="text-sm text-brown-600">{empty}</p> : <ul>{items}</ul>}
      {editing?.op === op && (
        <div className="mt-4 rounded-xl border border-cream-300 bg-cream-100 p-4">
          <FieldsForm
            key={`${op}-${editing.id}`} idPrefix={op} fields={op === "marker" ? markerFields : routeFields} initial={initial()} options={options}
            submitLabel={editing.id ? `Save ${op}` : `Add ${op}`}
            onSubmit={(v) => saveMapChildAction(op, mapId, editing.id, v)}
            onSaved={() => { setEditing(null); router.refresh(); }}
            extraActions={<Button type="button" variant="ghost" size="sm" onClick={() => setEditing(null)}>Cancel</Button>}
          />
        </div>
      )}
    </Card>
  );
  return (
    <div className="mt-6 grid gap-5">
      {section("marker", "Markers", markers.map((m) => row("marker", m.id, m.labelMl, `${m.lat}, ${m.lng}${m.eventId ? " · event" : ""}${m.placeId ? " · place" : ""}`)), "No markers yet.", markers.length)}
      {section("route", "Routes", routes.map((r) => row("route", r.id, r.nameMl, `${r.kind} · ${r.path.length} points`)), "No routes yet.", routes.length)}
      <ConfirmDialog
        open={!!del} onOpenChange={(o) => !o && setDel(null)} title={`Delete this ${del?.op ?? "item"}?`} description={del ? `"${del.label}" will be permanently deleted.` : undefined}
        confirmLabel="Delete" cancelLabel="Cancel"
        onConfirm={async () => {
          if (!del) return;
          const r = await deleteMapChildAction(del.op, mapId, del.id);
          if (r.ok) { toast.success("Deleted"); router.refresh(); } else toast.error(r.error);
        }}
      />
    </div>
  );
}
