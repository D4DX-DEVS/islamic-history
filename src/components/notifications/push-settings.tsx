"use client";
import * as React from "react";
import { Section, Toggle } from "@/components/account/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Locale } from "@/i18n/messages";
import { S } from "@/i18n/strings-push";

type Prefs = { dailyStory: boolean; onThisDay: boolean; reminders: boolean; notifyTime: string };
type State = "loading" | "unsupported" | "ios" | "notConfigured" | "denied" | "off" | "on";
const DEFAULTS: Prefs = { dailyStory: true, onThisDay: true, reminders: true, notifyTime: "07:00" };
const LS = "push-prefs-v1";

function urlBase64ToUint8Array(b64: string): Uint8Array {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
const loadPrefs = (): Prefs => { try { const v = JSON.parse(localStorage.getItem(LS) ?? "null"); if (v && /^\d\d:\d\d$/.test(v.notifyTime)) return { ...DEFAULTS, ...v }; } catch { /* storage unavailable */ } return DEFAULTS; };
const savePrefs = (p: Prefs) => { try { localStorage.setItem(LS, JSON.stringify(p)); } catch { /* ignore */ } };

async function api(method: "POST" | "PATCH" | "DELETE", body: unknown): Promise<boolean> {
  try {
    const r = await fetch("/api/push/subscribe", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    return r.ok;
  } catch { return false; }
}

export function PushSettings({ locale, vapidPublicKey, signedIn }: { locale: Locale; vapidPublicKey: string | null; signedIn: boolean }) {
  const s = S.en; // Text is in English like the rest of Settings; `locale` is still the language sent to the server.
  const [state, setState] = React.useState<State>("loading");
  const [prefs, setPrefs] = React.useState<Prefs>(DEFAULTS);
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<{ tone: "ok" | "err"; text: string } | null>(null);

  React.useEffect(() => {
    setPrefs(loadPrefs());
    const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (!supported) { setState(ios ? "ios" : "unsupported"); return; }
    if (!vapidPublicKey) { setState("notConfigured"); return; }
    if (Notification.permission === "denied") { setState("denied"); return; }
    let live = true;
    navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()).then((sub) => { if (live) setState(sub && Notification.permission === "granted" ? "on" : "off"); }).catch(() => { if (live) setState("off"); });
    return () => { live = false; };
  }, [vapidPublicKey]);

  const currentSub = async () => {
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise<null>((res) => setTimeout(() => res(null), 6000))]);
    return reg ? { reg, sub: await reg.pushManager.getSubscription() } : null;
  };

  async function enable() {
    if (!vapidPublicKey) return;
    setBusy(true); setMsg(null);
    try {
      const perm = await Notification.requestPermission(); // only ever called from this click handler
      if (perm !== "granted") { setState(perm === "denied" ? "denied" : "off"); return; }
      const ctx = await currentSub();
      if (!ctx) { setMsg({ tone: "err", text: s.needSw }); return; }
      const sub = ctx.sub ?? (await ctx.reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource }));
      const j = sub.toJSON();
      const ok = await api("POST", { endpoint: j.endpoint, keys: j.keys, locale, ...prefs });
      if (!ok) { await sub.unsubscribe().catch(() => false); setMsg({ tone: "err", text: s.failed }); return; }
      setState("on");
    } catch { setMsg({ tone: "err", text: s.failed }); } finally { setBusy(false); }
  }

  async function disable() {
    setBusy(true); setMsg(null);
    try {
      const ctx = await currentSub();
      if (ctx?.sub) { await api("DELETE", { endpoint: ctx.sub.endpoint }); await ctx.sub.unsubscribe().catch(() => false); }
      setState("off"); setMsg({ tone: "ok", text: s.removed });
    } finally { setBusy(false); }
  }

  async function change(patch: Partial<Prefs>) {
    const next = { ...prefs, ...patch };
    setPrefs(next); savePrefs(next); setMsg(null);
    const ctx = await currentSub();
    if (!ctx?.sub) return;
    const ok = await api("PATCH", { endpoint: ctx.sub.endpoint, locale, ...patch });
    setMsg(ok ? { tone: "ok", text: s.saved } : { tone: "err", text: s.saveFailed });
  }

  const note = (t: string, role: "note" | "alert" = "note") => <p role={role} className="rounded-xl border border-cream-300 bg-cream-100 px-4 py-3 text-sm leading-7 text-brown">{t}</p>;
  return (
    <Section title={s.title}>
      <p className="text-sm leading-7 text-brown-600">{s.intro}</p>
      {state === "loading" && <p className="text-sm text-brown-600" aria-live="polite">{s.working}</p>}
      {state === "unsupported" && note(s.unsupported)}
      {state === "ios" && note(s.iosInstall)}
      {state === "notConfigured" && note(s.notConfigured)}
      {state === "denied" && note(s.denied, "alert")}
      {state === "off" && <div><Button type="button" onClick={enable} disabled={busy}>{busy ? s.working : s.enable}</Button></div>}
      {state === "on" && (
        <>
          <p className="text-sm font-semibold text-brown">{s.on}</p>
          <div className="flex flex-col">
            <Toggle label={s.dailyStory} checked={prefs.dailyStory} onChange={(e) => change({ dailyStory: e.target.checked })} />
            <Toggle label={s.onThisDay} checked={prefs.onThisDay} onChange={(e) => change({ onThisDay: e.target.checked })} />
            <Toggle label={signedIn ? s.reminders : `${s.reminders} (${s.remindersGuest})`} checked={signedIn && prefs.reminders} disabled={!signedIn} onChange={(e) => change({ reminders: e.target.checked })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="push-time" className="text-sm font-semibold">{s.time}</label>
            <Input id="push-time" type="time" step={60} value={prefs.notifyTime} className="max-w-[10rem]" onChange={(e) => { if (/^\d\d:\d\d$/.test(e.target.value)) change({ notifyTime: e.target.value }); }} />
            <p className="text-xs text-brown-600">{s.timeHint}</p>
          </div>
          <div><Button type="button" variant="outline" onClick={disable} disabled={busy}>{busy ? s.working : s.disable}</Button></div>
          <p className="text-xs text-brown-600">{s.privacy}</p>
        </>
      )}
      {msg && <p role={msg.tone === "err" ? "alert" : "status"} className={`text-sm font-semibold ${msg.tone === "err" ? "text-[color:var(--danger)]" : "text-brown"}`}>{msg.text}</p>}
    </Section>
  );
}
