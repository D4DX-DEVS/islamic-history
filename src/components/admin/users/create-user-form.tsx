"use client";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Copy, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";
import { createCmsUserAction } from "@/server/actions/cms-users";
import { CMS_ROLES, createCmsUserSchema, ROLE_LABEL, type CreateCmsUserInput } from "./schema";

export function CreateUserForm() {
  const [pending, start] = useTransition();
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateCmsUserInput>({ resolver: zodResolver(createCmsUserSchema), defaultValues: { email: "", name: "", role: "CONTENT_EDITOR" } });

  const onSubmit = handleSubmit((v) =>
    start(async () => {
      const r = await createCmsUserAction(v);
      if (!r.ok) { toast.error(r.error); return; }
      setCreated({ email: r.email, password: r.tempPassword }); // held in memory only, for this dialog
      reset();
    }),
  );

  return (
    <Card className="p-4">
      <h2 className="mb-3 font-head text-lg font-bold text-brown">Create a CMS user</h2>
      <form onSubmit={onSubmit} noValidate className="grid items-start gap-3 md:grid-cols-[1.5fr_1fr_1fr_auto]">
        <Field label="Email" htmlFor="cu-email" error={errors.email?.message}><Input id="cu-email" type="email" autoComplete="off" aria-invalid={!!errors.email} {...register("email")} /></Field>
        <Field label="Name (optional)" htmlFor="cu-name" error={errors.name?.message}><Input id="cu-name" autoComplete="off" {...register("name")} /></Field>
        <Field label="Role" htmlFor="cu-role" error={errors.role?.message}>
          <Select id="cu-role" {...register("role")}>{CMS_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>
        </Field>
        <Button type="submit" disabled={pending} className="md:mt-7"><UserPlus size={16} aria-hidden /> {pending ? "Creating..." : "Create"}</Button>
      </form>
      <p className="mt-2 text-xs text-brown-600">A one-time temporary password is generated and shown once. The user must set up two-factor authentication at first sign-in.</p>

      <Dialog open={!!created} onOpenChange={(o) => !o && setCreated(null)}>
        <DialogContent>
          <DialogTitle>User created</DialogTitle>
          <DialogDescription className="mt-2 text-sm leading-7 text-brown-600">
            Give <b>{created?.email}</b> this temporary password through a secure channel. <b>It is shown only once</b> and cannot be shown again.
          </DialogDescription>
          <p className="mt-3 select-all break-all rounded-xl border border-cream-400 bg-cream-50 p-3 font-mono text-lg" data-testid="temp-password">{created?.password}</p>
          <div className="mt-5 flex justify-end gap-3">
            <Button type="button" variant="ghost" size="sm" onClick={async () => { try { await navigator.clipboard.writeText(created?.password ?? ""); toast.success("Copied"); } catch { toast.error("Copy failed; select the text instead"); } }}><Copy size={16} aria-hidden /> Copy</Button>
            <DialogClose asChild><Button size="sm">I have saved it</Button></DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
