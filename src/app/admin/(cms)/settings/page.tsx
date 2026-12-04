import type { Metadata } from "next";
import { requireAdmin } from "@/server/session";
import { getSettingsForAdmin, SETTING_META } from "@/server/cms/settings";
import { ErrorState } from "@/components/ui/states";
import { SettingForm, type SettingItem } from "@/components/admin/dash/settings-form";
import { fmtDateTime } from "@/components/admin/dash/format";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireAdmin("settings.manage");
  const r = await getSettingsForAdmin({ id: user.id, role: user.role });
  if (!r.ok) return <ErrorState title="Could not load settings" hint={r.error} />;
  const items: SettingItem[] = r.rows.map((s) => ({
    key: s.key,
    kind: s.key === "hijriAdjustDays" ? "number" : s.key === "maintenanceBanner" ? "banner" : "boolean",
    label: SETTING_META[s.key].label,
    description: SETTING_META[s.key].description,
    value: s.value,
    changedBy: s.changedBy,
    changedAt: s.changedAt ? fmtDateTime(s.changedAt) : null,
  }));
  return (
    <>
      <h1 className="mb-2 text-[28px] font-bold text-brown">Settings</h1>
      <p className="mb-4 max-w-2xl text-sm text-brown-600">App-wide settings. Every change is recorded in the audit log. Feature switches are stored now; pages begin honouring them as each feature is wired up. Only the Hijri adjustment is applied today.</p>
      <div className="grid gap-4 lg:grid-cols-2">{items.map((i) => <SettingForm key={i.key} item={i} />)}</div>
    </>
  );
}
