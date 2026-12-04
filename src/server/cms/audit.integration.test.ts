import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { auditWhere, csvCell, exportAuditCsv, listAudit } from "./audit";
import type { CmsActor } from "./guard";

const RUN = `itaudit${Date.now()}`;
let admin: CmsActor, editor: CmsActor, reviewer: CmsActor;

beforeAll(async () => {
  const get = async (e: string): Promise<CmsActor> => { const u = await db.user.findUniqueOrThrow({ where: { email: e } }); return { id: u.id, role: u.adminRole! }; };
  admin = await get(process.env.SEED_SUPER_ADMIN_EMAIL ?? "admin@local.test");
  editor = await get("editor@local.test");
  reviewer = await get("reviewer@local.test");
  await db.auditLog.createMany({
    data: [
      { actorId: editor.id, action: `${RUN}.create`, entity: RUN, entityId: "1", detail: { note: "=HYPERLINK(\"http://evil\")" } },
      { actorId: editor.id, action: `${RUN}.update`, entity: RUN, entityId: "2", detail: { a: 1 } },
      { actorId: reviewer.id, action: `other.${RUN}`, entity: `${RUN}-b`, entityId: "3" },
    ],
  });
});

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { OR: [{ entity: { startsWith: RUN } }, { action: "audit.export", actorId: admin.id }] } });
  await db.$disconnect();
});

describe("audit log", () => {
  it("denies roles without audit.view", async () => {
    expect((await listAudit(editor, {})).ok).toBe(false);
    expect((await exportAuditCsv(reviewer, {})).ok).toBe(false);
  });

  it("filters by actor, action prefix, entity and date range and paginates", async () => {
    const byPrefix = await listAudit(admin, { action: `${RUN}.` });
    expect(byPrefix.ok && byPrefix.total).toBe(2);
    const byActor = await listAudit(admin, { actor: reviewer.id, entity: `${RUN}-b` });
    expect(byActor.ok && byActor.total).toBe(1);
    const today = new Date().toISOString().slice(0, 10);
    const inRange = await listAudit(admin, { action: `${RUN}.`, from: today, to: today });
    expect(inRange.ok && inRange.total).toBe(2);
    const past = await listAudit(admin, { action: `${RUN}.`, to: "2000-01-01" });
    expect(past.ok && past.total).toBe(0);
    const p = await listAudit(admin, { page: 999 });
    expect(p.ok && p.rows.length).toBe(0);
    expect(auditWhere({ from: "garbage" }).createdAt).toBeUndefined();
  });

  it("escapes CSV and neutralises formula injection", async () => {
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("+cmd")).toBe("'+cmd");
    expect(csvCell("-x")).toBe("'-x");
    expect(csvCell("@sum")).toBe("'@sum");
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell(null)).toBe("");
    const r = await exportAuditCsv(admin, { action: `${RUN}.` });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.rows).toBe(2);
    const lines = r.csv.trim().split("\r\n");
    expect(lines[0]).toBe("time,actor,action,entity,entityId,detail");
    // detail JSON starts with "{" so it is quoted, never a bare formula; the formula text stays inside the JSON string
    expect(lines.slice(1).every((l) => !/(^|,)[=+@]/.test(l))).toBe(true);
    expect(await db.auditLog.count({ where: { action: "audit.export", actorId: admin.id } })).toBeGreaterThan(0);
  });
});
