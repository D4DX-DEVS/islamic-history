import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { resolveSettings, SETTING_DEFAULTS } from "@/lib/content/settings";
import { getSettingsForAdmin, updateSetting } from "./settings";
import type { CmsActor } from "./guard";

const KEYS = ["hijriAdjustDays", "maintenanceBanner", "featureMaps"];
let admin: CmsActor, editor: CmsActor;
let saved: { key: string; value: unknown }[] = [];

beforeAll(async () => {
  const a = await db.user.findUniqueOrThrow({ where: { email: process.env.SEED_SUPER_ADMIN_EMAIL ?? "admin@local.test" } });
  const e = await db.user.findUniqueOrThrow({ where: { email: "editor@local.test" } });
  admin = { id: a.id, role: a.adminRole! }; editor = { id: e.id, role: e.adminRole! };
  saved = await db.appSetting.findMany({ where: { key: { in: KEYS } } });
});

afterAll(async () => {
  await db.appSetting.deleteMany({ where: { key: { in: KEYS } } });
  for (const s of saved) await db.appSetting.create({ data: { key: s.key, value: s.value as never } });
  await db.$disconnect();
});

describe("settings", () => {
  it("resolves safe defaults for missing, unknown and invalid rows", () => {
    expect(resolveSettings([])).toEqual(SETTING_DEFAULTS);
    const r = resolveSettings([{ key: "hijriAdjustDays", value: 9 }, { key: "bogus", value: 1 }, { key: "featureMaps", value: false }]);
    expect(r.hijriAdjustDays).toBe(0);
    expect(r.featureMaps).toBe(false);
  });

  it("denies non Super Admin", async () => {
    expect((await updateSetting(editor, "featureMaps", false)).ok).toBe(false);
    expect((await getSettingsForAdmin(editor)).ok).toBe(false);
  });

  it("validates input", async () => {
    const bad: [string, unknown][] = [["hijriAdjustDays", 3], ["hijriAdjustDays", 1.5], ["hijriAdjustDays", "1"], ["featureMaps", "yes"], ["maintenanceBanner", { ml: "x".repeat(301), en: "" }], ["nope", 1]];
    for (const [k, v] of bad) expect((await updateSetting(admin, k, v)).ok, `${k}=${JSON.stringify(v)}`).toBe(false);
  });

  it("saves, audits and reports last changed by", async () => {
    const q = { action: "setting.update", entityId: "hijriAdjustDays" };
    const before = await db.auditLog.count({ where: q });
    expect((await updateSetting(admin, "hijriAdjustDays", 1)).ok).toBe(true);
    expect((await db.appSetting.findUniqueOrThrow({ where: { key: "hijriAdjustDays" } })).value).toBe(1);
    expect(await db.auditLog.count({ where: q })).toBe(before + 1);
    expect((await updateSetting(admin, "maintenanceBanner", { ml: "പരിപാലനം", en: "Maintenance" })).ok).toBe(true);
    const r = await getSettingsForAdmin(admin);
    expect(r.ok).toBe(true);
    if (r.ok) {
      const row = r.rows.find((x) => x.key === "hijriAdjustDays")!;
      expect(row.value).toBe(1);
      expect(row.changedBy).toBeTruthy();
      expect(row.changedAt).toBeInstanceOf(Date);
    }
  });
});
