import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/server/session";
import { listUsers } from "@/server/cms/users";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { Table, Td, Th } from "@/components/ui/table";
import { Pager } from "@/components/admin/media/pager";
import { CreateUserForm } from "@/components/admin/users/create-user-form";
import { CMS_ROLES, ROLE_LABEL } from "@/components/admin/users/schema";

export const metadata: Metadata = { title: "Users & roles" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; status?: string; page?: string }> }) {
  await requireAdmin("user.manage");
  const sp = await searchParams;
  const role = sp.role && (["CMS", "NONE", ...CMS_ROLES] as string[]).includes(sp.role) ? sp.role : undefined;
  const status = sp.status === "active" || sp.status === "deactivated" ? sp.status : undefined;
  let data;
  try {
    data = await listUsers({ q: sp.q, role, status, page: Number(sp.page) || 1 });
  } catch {
    return <ErrorState title="Could not load users" hint="Please refresh the page." />;
  }
  return (
    <>
      <h1 className="mb-4 text-[28px] font-bold text-brown">Users &amp; roles</h1>
      <CreateUserForm />
      <form className="my-4 flex flex-wrap gap-3" role="search">
        <Input name="q" defaultValue={sp.q} placeholder="Search name, email or phone" aria-label="Search users" className="max-w-xs" />
        <Select name="role" defaultValue={role ?? ""} aria-label="Role filter" className="max-w-[14rem]">
          <option value="">All users</option><option value="CMS">Any CMS role</option><option value="NONE">No CMS role (readers)</option>
          {CMS_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
        </Select>
        <Select name="status" defaultValue={status ?? ""} aria-label="Status filter" className="max-w-[12rem]">
          <option value="">Any status</option><option value="active">Active</option><option value="deactivated">Deactivated</option>
        </Select>
        <Button type="submit" variant="outline" size="sm">Filter</Button>
      </form>
      {data.items.length === 0 ? (
        <EmptyState title="No users found" hint="Clear the filters or search for something else." />
      ) : (
        <Table>
          <thead><tr><Th>User</Th><Th>Email / phone</Th><Th>Role</Th><Th>Created</Th><Th>2FA</Th><Th>Status</Th></tr></thead>
          <tbody>
            {data.items.map((u) => (
              <tr key={u.id}>
                <Td><Link href={`/admin/users/${u.id}`} className="font-semibold text-brown-500 underline underline-offset-4">{u.name || "(no name)"}</Link></Td>
                <Td>{u.email ?? u.phone ?? "-"}</Td>
                <Td>{u.role ? <Badge tone={u.role === "SUPER_ADMIN" ? "brand" : "info"}>{ROLE_LABEL[u.role]}</Badge> : <span className="text-brown-600">Reader</span>}</Td>
                <Td>{u.createdAt.toISOString().slice(0, 10)}</Td>
                <Td>{u.role ? <Badge tone={u.twoFactorEnabled ? "success" : "amber"}>{u.twoFactorEnabled ? "Enabled" : "Not enrolled"}</Badge> : "-"}</Td>
                <Td><Badge tone={u.deleted ? "danger" : "success"}>{u.deleted ? "Deactivated" : "Active"}</Badge></Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      <Pager base="/admin/users" params={{ q: sp.q, role, status }} page={data.page} pages={data.pages} total={data.total} />
    </>
  );
}
