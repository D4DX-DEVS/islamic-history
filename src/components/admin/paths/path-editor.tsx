"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, Plus, Save, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { deletePathAction, savePathAction } from "@/server/actions/cms-paths";
import { pathSchema, type PathInput } from "./schema";

type Option = { kind: "article" | "quiz"; refId: string; label: string };
type Item = Option & { note?: string };

export function PathEditor({ initial, initialItems, options, isDemo }: { initial: PathInput; initialItems: Item[]; options: Option[]; isDemo: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [items, setItems] = useState<Item[]>(initialItems);
  const [search, setSearch] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<PathInput>({ resolver: zodResolver(pathSchema), defaultValues: initial });

  const chosen = useMemo(() => new Set(items.map((i) => `${i.kind}:${i.refId}`)), [items]);
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return options.filter((o) => !chosen.has(`${o.kind}:${o.refId}`) && (!q || o.label.toLowerCase().includes(q))).slice(0, 12);
  }, [options, chosen, search]);
  const move = (i: number, d: -1 | 1) => setItems((a) => { const b = [...a]; [b[i], b[i + d]] = [b[i + d], b[i]]; return b; });

  const onSubmit = handleSubmit((v) =>
    start(async () => {
      const r = await savePathAction({ ...v, items: items.map(({ kind, refId }) => ({ kind, refId })) });
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Learning path saved");
      if (!v.id) router.replace(`/admin/paths/${r.id}`);
      else router.refresh();
    }),
  );

  return (
    <>
      <form onSubmit={onSubmit} noValidate className="grid gap-5">
        <div className="grid gap-4 rounded-card border border-cream-300 bg-cream-50 p-4 md:grid-cols-2">
          <Field label="Title (Malayalam)" htmlFor="p-tml" error={errors.titleMl?.message}><Input id="p-tml" lang="ml" aria-invalid={!!errors.titleMl} {...register("titleMl")} /></Field>
          <Field label="Title (English)" htmlFor="p-ten" hint="Optional."><Input id="p-ten" {...register("titleEn")} /></Field>
          <Field label="Description (Malayalam)" htmlFor="p-dml"><Textarea id="p-dml" lang="ml" rows={3} {...register("descriptionMl")} /></Field>
          <Field label="Description (English)" htmlFor="p-den"><Textarea id="p-den" rows={3} {...register("descriptionEn")} /></Field>
          <div className="flex flex-col gap-1 md:col-span-2">
            <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-5 accent-[#3A2214]" {...register("certificate")} /> Offers a completion certificate</label>
            <p className="ml-7 text-xs text-brown-600">The flag is stored and shown to learners; generating the certificate PDF is Phase 3.</p>
            <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-5 accent-[#3A2214]" {...register("featured")} /> Featured (promoted on the learning-paths page)</label>
            <label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-5 accent-[#3A2214]" {...register("published")} /> Published (visible to readers)</label>
            <p className="text-sm text-brown-600">Sample (DEMO) content: {isDemo ? <Badge tone="amber">DEMO</Badge> : <Badge>No</Badge>} <span className="text-xs">(read-only)</span></p>
          </div>
        </div>

        <section aria-labelledby="p-items" className="rounded-card border border-cream-300 bg-cream-50 p-4">
          <h2 id="p-items" className="mb-3 font-head text-lg font-bold text-brown">Items ({items.length})</h2>
          {items.length === 0 ? <p className="mb-3 text-sm text-brown-600">No items yet. Add published articles and quizzes below, in learning order.</p> : (
            <ol className="mb-4 grid gap-2">
              {items.map((it, i) => (
                <li key={`${it.kind}:${it.refId}`} className="flex flex-wrap items-center gap-2 rounded-xl border border-cream-300 bg-cream p-2">
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-brown text-sm font-bold text-cream">{i + 1}</span>
                  <Badge tone={it.kind === "quiz" ? "info" : "neutral"}>{it.kind === "quiz" ? "Quiz" : "Article"}</Badge>
                  <span className="min-w-0 flex-1 font-semibold">{it.label}{it.note && <span className="block text-xs font-normal text-[#7A1F13]">{it.note}</span>}</span>
                  <Button type="button" variant="ghost" className="size-11 min-h-11" aria-label={`Move ${it.label} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={16} aria-hidden /></Button>
                  <Button type="button" variant="ghost" className="size-11 min-h-11" aria-label={`Move ${it.label} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown size={16} aria-hidden /></Button>
                  <Button type="button" variant="ghost" className="size-11 min-h-11" aria-label={`Remove ${it.label}`} onClick={() => setItems((a) => a.filter((_, j) => j !== i))}><X size={16} aria-hidden /></Button>
                </li>
              ))}
            </ol>
          )}
          <Field label="Add an item" htmlFor="p-search" hint="Search published articles and quizzes. Only published articles can be added.">
            <Input id="p-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Type to search…" />
          </Field>
          <ul className="mt-2 grid gap-1" aria-label="Search results">
            {matches.map((o) => (
              <li key={`${o.kind}:${o.refId}`}>
                <button type="button" className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-cream-300 px-3 text-left text-sm hover:bg-cream-200" onClick={() => setItems((a) => [...a, o])}>
                  <Plus size={14} aria-hidden /> <Badge tone={o.kind === "quiz" ? "info" : "neutral"}>{o.kind === "quiz" ? "Quiz" : "Article"}</Badge> {o.label}
                </button>
              </li>
            ))}
            {matches.length === 0 && <li className="text-sm text-brown-600">No matching items.</li>}
          </ul>
        </section>

        <div className="sticky bottom-0 z-10 flex flex-wrap items-center gap-3 border-t border-cream-300 bg-cream py-3">
          <Button type="submit" disabled={pending}><Save size={16} aria-hidden /> {pending ? "Saving..." : "Save path"}</Button>
          {initial.id && <Button type="button" variant="ghost" className="ml-auto text-[#9B2C1F]" onClick={() => setConfirmDelete(true)}><Trash2 size={16} aria-hidden /> Delete path</Button>}
        </div>
      </form>
      <ConfirmDialog
        open={confirmDelete} onOpenChange={setConfirmDelete} title="Delete this learning path?" confirmLabel="Delete path" cancelLabel="Cancel"
        description="Learner progress on this path is removed too. This cannot be undone."
        onConfirm={async () => {
          const r = await deletePathAction(initial.id!);
          if (!r.ok) { toast.error(r.error); return; }
          toast.success("Learning path deleted");
          router.replace("/admin/paths");
        }}
      />
    </>
  );
}
