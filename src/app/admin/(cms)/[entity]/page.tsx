import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EntityList, NewButton, type ListParams } from "@/components/admin/crud/entity-list";
import { EntityNotice } from "@/components/admin/crud/notice";
import { ErrorState } from "@/components/ui/states";
import { can } from "@/lib/rbac";
import { getEntityDef } from "@/server/cms/crud/entities";
import { listEntities, loadOptions } from "@/server/cms/crud/service";
import { requireAdmin } from "@/server/session";

type Props = { params: Promise<{ entity: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const def = getEntityDef((await params).entity);
  return { title: def ? `${def.plural} · CMS` : "CMS" };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function EntityListPage({ params, searchParams }: Props) {
  const def = getEntityDef((await params).entity);
  if (!def) notFound(); // static sibling routes (articles, users...) are owned by other modules and win over this segment
  const user = await requireAdmin(def.viewCap);
  const sp = await searchParams;
  const actor = { id: user.id, role: user.role };
  const p: ListParams = {
    q: one(sp.q).slice(0, 100), page: Math.max(1, parseInt(one(sp.page), 10) || 1), sort: one(sp.sort), dir: one(sp.dir) === "desc" ? "desc" : "asc",
    filters: Object.fromEntries((def.filters ?? []).map((n) => [n, one(sp[`f_${n}`])])),
  };
  const [list, opts] = await Promise.all([listEntities(actor, def.key, p), loadOptions(actor, def.key)]);
  const canEdit = can(user.role, def.cap);
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold text-brown">{def.plural}</h1>
        {canEdit && <NewButton def={def} />}
      </div>
      <EntityNotice def={def} />
      {!list.ok || !opts.ok ? (
        <ErrorState title="Could not load this list" hint="Reload the page. If it keeps failing, contact a Super Admin." />
      ) : (
        <EntityList def={def} rows={list.rows} total={list.total} page={list.page} pages={list.pages} params={p} options={opts.options} canEdit={canEdit} />
      )}
    </>
  );
}
