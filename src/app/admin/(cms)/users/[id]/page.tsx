import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/session";
import { getUserSafe } from "@/server/cms/users";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { UserActions } from "@/components/admin/users/user-actions";
import { ROLE_LABEL } from "@/components/admin/users/schema";

export const metadata: Metadata = { title: "User" };

export default async function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin("user.manage");
  const { id } = await params;
  const u = await getUserSafe(id);
  if (!u) notFound();
  const rows: [string, React.ReactNode][] = [
    ["Email", u.email ?? "-"], ["Phone", u.phone ?? "-"], ["Created", u.createdAt.toISOString().slice(0, 10)],
    ["Role", u.role ? <Badge tone="info">{ROLE_LABEL[u.role]}</Badge> : "Reader (no CMS role)"],
    ["2FA", u.role ? <Badge tone={u.twoFactorEnabled ? "success" : "amber"}>{u.twoFactorEnabled ? "Enabled" : "Not enrolled"}</Badge> : "-"],
    ["Status", <Badge key="s" tone={u.deleted ? "danger" : "success"}>{u.deleted ? "Deactivated" : "Active"}</Badge>],
  ];
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/admin/users" className="text-brown-500 underline underline-offset-4">Users</Link> / {u.name || u.email || u.id}</p>
      <h1 className="mb-4 text-[28px] font-bold text-brown">{u.name || "(no name)"}</h1>
      <Card className="mb-5 p-4">
        <dl className="grid gap-2 sm:grid-cols-[10rem_1fr]">
          {rows.map(([k, v]) => (<div key={k} className="contents"><dt className="font-semibold">{k}</dt><dd>{v}</dd></div>))}
        </dl>
      </Card>
      <UserActions user={{ id: u.id, role: u.role, deleted: u.deleted, hasPassword: u.hasPassword, twoFactorEnabled: u.twoFactorEnabled }} isSelf={me.id === u.id} />
    </>
  );
}
