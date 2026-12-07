import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EntityForm } from "@/components/admin/crud/entity-form";
import { toFormDef } from "@/server/cms/crud/types";
import { EntityNotice } from "@/components/admin/crud/notice";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/states";
import { can } from "@/lib/rbac";
import { getEntityDef } from "@/server/cms/crud/entities";
import { loadOptions } from "@/server/cms/crud/service";
import { emptyValues } from "@/server/cms/crud/values";
import { requireAdmin } from "@/server/session";

type Props = { params: Promise<{ entity: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const def = getEntityDef((await params).entity);
  return { title: def ? `New ${def.label.toLowerCase()} · CMS` : "CMS" };
}

export default async function NewEntityPage({ params }: Props) {
  const def = getEntityDef((await params).entity);
  if (!def) notFound();
  const user = await requireAdmin(def.cap); // roles without the capability are sent back with a "denied" notice
  const opts = await loadOptions({ id: user.id, role: user.role }, def.key);
  return (
    <>
      <p className="mb-1 text-sm"><Link href={`/admin/${def.key}`} className="text-brown-500 underline">{def.plural}</Link> / New</p>
      <h1 className="mb-4 text-[28px] font-bold text-brown">New {def.label.toLowerCase()}</h1>
      <EntityNotice def={def} />
      {!can(user.role, def.cap) || !opts.ok ? (
        <ErrorState title="Could not open the form" />
      ) : (
        <Card className="p-6"><EntityForm def={toFormDef(def)} initial={emptyValues(def.fields)} options={opts.options} readOnly={false} /></Card>
      )}
    </>
  );
}
