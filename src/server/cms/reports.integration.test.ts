import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { addReportNote, assignReport, getReport, listReports, setReportStatus } from "./reports";
import type { CmsActor } from "./guard";

const RUN = `IT-REPORT-${Date.now()}`;
let editor: CmsActor, publisher: CmsActor, translator: CmsActor;
let fid = "", readerId = "";

beforeAll(async () => {
  const get = async (n: string): Promise<CmsActor> => { const u = await db.user.findUniqueOrThrow({ where: { email: `${n}@local.test` } }); return { id: u.id, role: u.adminRole! }; };
  [editor, publisher, translator] = await Promise.all([get("editor"), get("publisher"), get("translator")]);
  readerId = (await db.user.create({ data: { email: `${RUN}@x.test` } })).id; // a user WITHOUT a CMS role
  fid = (await db.feedback.create({ data: { kind: "ERROR_FACT", comment: `${RUN} wrong date`, contactEmail: "r@x.test" } })).id;
});

afterAll(async () => {
  await db.auditLog.deleteMany({ where: { entity: "feedback", entityId: fid } });
  await db.feedback.deleteMany({ where: { comment: { startsWith: RUN } } });
  await db.user.deleteMany({ where: { id: readerId } });
  await db.$disconnect();
});

describe("report queue", () => {
  it("denies roles without report.manage", async () => {
    expect((await listReports(publisher, {})).ok).toBe(false);
    expect((await getReport(translator, fid)).ok).toBe(false);
    expect((await assignReport(publisher, { id: fid, assigneeId: editor.id })).ok).toBe(false);
    expect((await setReportStatus(translator, { id: fid, to: "CLOSED" })).ok).toBe(false);
    expect((await addReportNote(publisher, { id: fid, note: "x" })).ok).toBe(false);
  });

  it("lists with search and filters", async () => {
    const r = await listReports(editor, { q: RUN, status: "NEW", kind: "ERROR_FACT" });
    expect(r.ok && r.rows.some((x) => x.id === fid)).toBe(true);
    const none = await listReports(editor, { q: RUN, status: "CLOSED" });
    expect(none.ok && none.total).toBe(0);
  });

  it("enforces assignment rules and the status machine, auditing each change", async () => {
    expect((await setReportStatus(editor, { id: fid, to: "IN_PROGRESS" })).ok).toBe(false); // NEW -> IN_PROGRESS invalid
    expect((await setReportStatus(editor, { id: fid, to: "ASSIGNED" })).ok).toBe(false); // needs an assignee
    expect((await assignReport(editor, { id: fid, assigneeId: readerId })).ok).toBe(false); // not a CMS user
    expect((await assignReport(editor, { id: fid, assigneeId: "nope" })).ok).toBe(false);
    const a = await assignReport(editor, { id: fid, assigneeId: editor.id });
    expect(a.ok && a.status).toBe("ASSIGNED");
    expect((await setReportStatus(editor, { id: fid, to: "IN_PROGRESS" })).ok).toBe(true);
    expect((await assignReport(editor, { id: fid, assigneeId: null })).ok).toBe(false); // cannot drop assignee mid-work
    expect((await setReportStatus(editor, { id: fid, to: "NEW" })).ok).toBe(false); // IN_PROGRESS -> NEW invalid
  });

  it("completes the flow, supports reopen and notes", async () => {
    expect((await setReportStatus(editor, { id: fid, to: "FIXED", note: "Corrected the date" })).ok).toBe(true);
    expect((await setReportStatus(editor, { id: fid, to: "NEW" })).ok).toBe(false); // FIXED -> NEW invalid
    expect((await setReportStatus(editor, { id: fid, to: "CLOSED" })).ok).toBe(true);
    expect((await setReportStatus(editor, { id: fid, to: "IN_PROGRESS", note: "Reopened" })).ok).toBe(true); // reopen
    expect((await addReportNote(editor, { id: fid, note: "   " })).ok).toBe(false);
    expect((await addReportNote(editor, { id: fid, note: "x".repeat(2001) })).ok).toBe(false);
    expect((await addReportNote(editor, { id: fid, note: "Checked sources" })).ok).toBe(true);

    const d = await getReport(editor, fid);
    expect(d.ok).toBe(true);
    if (!d.ok) return;
    const actions = d.timeline.map((t) => t.action);
    expect(actions).toEqual(expect.arrayContaining(["report.assign", "report.status", "report.note"]));
    const noted = d.timeline.find((t) => (t.detail as { note?: string } | null)?.note === "Corrected the date");
    expect(noted).toBeTruthy();
    expect(d.users.every((u) => u.adminRole)).toBe(true);
    expect(d.users.some((u) => u.id === readerId)).toBe(false);
    expect((await getReport(editor, "missing")).ok).toBe(false);
  });
});
