import { requireAdmin } from "@/server/session";
import { exportAuditCsv } from "@/server/cms/audit";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = await requireAdmin("audit.view");
  const sp = new URL(req.url).searchParams;
  const g = (k: string) => sp.get(k) ?? undefined;
  const r = await exportAuditCsv({ id: user.id, role: user.role }, { actor: g("actor"), action: g("action"), entity: g("entity"), from: g("from"), to: g("to") });
  if (!r.ok) return new Response("Forbidden", { status: 403 });
  return new Response(r.csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="audit-log-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
