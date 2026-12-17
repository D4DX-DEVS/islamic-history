import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EntityForm } from "@/components/admin/crud/entity-form";
import { toFormDef } from "@/server/cms/crud/types";
import { MapChildren } from "@/components/admin/crud/map-children";
import { BookStructure, LinksEditor } from "@/components/admin/books/book-editors";
import { getBookTree, getLinksForEdit } from "@/server/cms/books";
import { EntityNotice } from "@/components/admin/crud/notice";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/states";
import { can } from "@/lib/rbac";
import { listMapChildren } from "@/server/cms/crud/children";
import { getEntityDef } from "@/server/cms/crud/entities";
import { getEntity, loadOptions } from "@/server/cms/crud/service";
import { requireAdmin } from "@/server/session";

type Props = { params: Promise<{ entity: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const def = getEntityDef((await params).entity);
  return { title: def ? `${def.label} · CMS` : "CMS" };
}

export default async function EditEntityPage({ params }: Props) {
  const { entity, id } = await params;
  const def = getEntityDef(entity);
  if (!def) notFound();
  const user = await requireAdmin(def.viewCap);
  const actor = { id: user.id, role: user.role };
  const [row, opts] = await Promise.all([getEntity(actor, def.key, id), loadOptions(actor, def.key)]);
  if (!row.ok && row.code === "NOT_FOUND") notFound();
  if (!row.ok || !opts.ok) return <ErrorState title="Could not load this item" hint="Reload the page, or go back to the list." />;
  const canEdit = can(user.role, def.cap);
  const kids = def.key === "maps" ? await listMapChildren(actor, id) : null;
  const [tree, bookLinks] = def.key === "books" ? await Promise.all([getBookTree(id), getLinksForEdit({ bookId: id, chapterId: null })]) : [null, null];
  return (
    <>
      <p className="mb-1 text-sm"><Link href={`/admin/${def.key}`} className="text-brown-500 underline">{def.plural}</Link> / {row.label}</p>
      <h1 className="mb-4 flex flex-wrap items-center gap-3 text-[28px] font-bold text-brown">
        {canEdit ? "Edit" : "View"} {def.label.toLowerCase()}
        {!canEdit && <Badge tone="info">Read-only for your role</Badge>}
      </h1>
      <EntityNotice def={def} />
      {def.model === "notification" && (
        <p className="mb-4 text-sm">Status: {row.meta.sentAt ? <Badge tone="success">Sent {row.meta.sentAt.slice(0, 16).replace("T", " ")} UTC</Badge> : <Badge tone="neutral">Not sent</Badge>}</p>
      )}
      <Card className="p-6"><EntityForm def={toFormDef(def)} id={id} label={row.label} initial={row.values} options={opts.options} readOnly={!canEdit} /></Card>
      {tree?.ok && <BookStructure tree={tree} canEdit={canEdit} />}
      {bookLinks?.ok && <div className="mt-5"><LinksEditor bookId={id} chapterId={null} data={bookLinks} canEdit={canEdit} /></div>}
      {kids?.ok && <MapChildren mapId={id} markers={kids.markers} routes={kids.routes} events={kids.events} places={kids.places} canEdit={canEdit} />}
    </>
  );
}
