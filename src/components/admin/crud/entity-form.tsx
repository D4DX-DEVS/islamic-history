"use client";
import { useRouter } from "next/navigation";
import { createEntityAction, updateEntityAction } from "@/server/actions/cms-crud";
import type { EntityFormDef, Opt } from "@/server/cms/crud/types";
import { DeleteButton } from "./delete-button";
import { FieldsForm } from "./fields-form";

export function EntityForm({ def, id, initial, options, readOnly, label }: {
  def: EntityFormDef; id?: string; initial: Record<string, unknown>; options: Record<string, Opt[]>; readOnly: boolean; label?: string;
}) {
  const router = useRouter();
  return (
    <FieldsForm
      fields={def.fields} initial={initial} options={options} readOnly={readOnly} excludeId={id}
      submitLabel={id ? "Save changes" : `Create ${def.label.toLowerCase()}`}
      onSubmit={async (values) => (id ? updateEntityAction(def.key, id, values) : createEntityAction(def.key, values))}
      onSaved={() => { if (id) router.refresh(); else router.push(`/admin/${def.key}`); }}
      extraActions={id && label ? <DeleteButton entityKey={def.key} id={id} label={label} entityLabel={def.label} redirectTo={`/admin/${def.key}`} /> : undefined}
    />
  );
}
