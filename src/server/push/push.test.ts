import { describe, expect, it } from "vitest";
import { toHijri } from "@/lib/hijri";
import { isCronAuthorized } from "./cron-auth";
import { pickDaily } from "./messages";
import { makePayload, safePath, serializePayload } from "./payload";
import { hasTimePassed, istDateKey, istDayNumber, istMinutes, parseHm } from "./time";
import { patchSchema, subscribeSchema } from "./subscription";

const P256 = "B".repeat(87);
const AUTH = "a".repeat(22);
const good = { endpoint: "https://fcm.googleapis.com/fcm/send/abc123", keys: { p256dh: P256, auth: AUTH } };

describe("IST helpers", () => {
  it("rolls the IST date at 18:30 UTC", () => {
    expect(istDateKey(new Date("2026-03-10T18:29:59Z"))).toBe("2026-03-10");
    expect(istDateKey(new Date("2026-03-10T18:30:00Z"))).toBe("2026-03-11");
  });
  it("computes minutes since IST midnight and the time window", () => {
    const now = new Date("2026-03-10T01:30:00Z"); // 07:00 IST
    expect(istMinutes(now)).toBe(420);
    expect(hasTimePassed("07:00", now)).toBe(true);
    expect(hasTimePassed("07:01", now)).toBe(false);
    expect(hasTimePassed("bad", now)).toBe(false);
    expect(parseHm("24:00")).toBeNull();
    expect(parseHm("23:59")).toBe(1439);
  });
  it("day number changes exactly at IST midnight", () => {
    expect(istDayNumber(new Date("2026-03-10T18:30:00Z"))).toBe(istDayNumber(new Date("2026-03-10T18:29:00Z")) + 1);
  });
});

describe("daily story rotation", () => {
  const items = [{ slug: "c" }, { slug: "a" }, { slug: "b" }];
  it("is deterministic, order-independent and cycles day by day", () => {
    const d1 = new Date("2026-03-10T06:00:00Z"), d2 = new Date("2026-03-11T06:00:00Z"), d4 = new Date("2026-03-13T06:00:00Z");
    expect(pickDaily(items, d1)).toEqual(pickDaily([...items].reverse(), d1));
    expect(pickDaily(items, d2)!.slug).not.toBe(pickDaily(items, d1)!.slug);
    expect(pickDaily(items, d4)!.slug).toBe(pickDaily(items, d1)!.slug);
  });
  it("returns null with no candidates", () => expect(pickDaily([], new Date())).toBeNull());
});

describe("hijri day used for On this day", () => {
  it("applies the admin adjustment", () => {
    const d = new Date("2026-03-10T06:00:00Z");
    const base = toHijri(d, 0), plus = toHijri(d, 1);
    expect(plus.day === base.day + 1 || plus.day === 1).toBe(true);
  });
});

describe("payload", () => {
  it("keeps same-origin paths only", () => {
    expect(safePath("/articles/x")).toBe("/articles/x");
    expect(safePath("//evil.com")).toBe("/");
    expect(safePath("https://evil.com")).toBe("/");
    expect(safePath("/\\evil.com")).toBe("/");
  });
  it("is small and clipped", () => {
    const p = makePayload({ title: "t".repeat(500), body: "b".repeat(2000), url: "/x", tag: "z" });
    expect(p.title.length).toBeLessThanOrEqual(80);
    expect(p.body.length).toBeLessThanOrEqual(180);
    expect(serializePayload({ title: "x", body: "y", url: "/a", tag: "t" }).length).toBeLessThan(500);
  });
});

describe("subscription validation", () => {
  it("accepts a valid subscription and applies defaults", () => {
    const r = subscribeSchema.parse(good);
    expect(r).toMatchObject({ locale: "ml", notifyTime: "07:00", dailyStory: true });
  });
  it("rejects http endpoints, non-urls and bad keys/time", () => {
    expect(subscribeSchema.safeParse({ ...good, endpoint: "http://push.example.com/x" }).success).toBe(false);
    expect(subscribeSchema.safeParse({ ...good, endpoint: "javascript:alert(1)" }).success).toBe(false);
    expect(subscribeSchema.safeParse({ ...good, keys: { p256dh: "short", auth: AUTH } }).success).toBe(false);
    expect(subscribeSchema.safeParse({ ...good, keys: { p256dh: P256, auth: "bad key!" } }).success).toBe(false);
    expect(subscribeSchema.safeParse({ ...good, keys: { p256dh: P256 } }).success).toBe(false);
    expect(subscribeSchema.safeParse({ ...good, notifyTime: "7am" }).success).toBe(false);
    expect(subscribeSchema.safeParse({ ...good, locale: "fr" }).success).toBe(false);
  });
  it("patch requires a valid endpoint and HH:mm", () => {
    expect(patchSchema.safeParse({ endpoint: good.endpoint, notifyTime: "20:30", onThisDay: false }).success).toBe(true);
    expect(patchSchema.safeParse({ endpoint: "http://x.test/a", notifyTime: "20:30" }).success).toBe(false);
    expect(patchSchema.safeParse({ endpoint: good.endpoint, notifyTime: "25:00" }).success).toBe(false);
  });
});

describe("cron auth", () => {
  const secret = "s3cret-value-123";
  it("accepts only the exact bearer secret", () => {
    expect(isCronAuthorized(`Bearer ${secret}`, secret)).toBe(true);
    expect(isCronAuthorized(`Bearer ${secret}x`, secret)).toBe(false);
    expect(isCronAuthorized(secret, secret)).toBe(false);
    expect(isCronAuthorized(null, secret)).toBe(false);
    expect(isCronAuthorized("Bearer ", secret)).toBe(false);
  });
  it("never authorises when the secret is unset or weak", () => {
    expect(isCronAuthorized("Bearer ", "")).toBe(false);
    expect(isCronAuthorized("Bearer x", undefined)).toBe(false);
  });
});

describe("push endpoint allow-list (SSRF)", () => {
  const ok = (e: string) => subscribeSchema.safeParse({ ...good, endpoint: e }).success;
  it("accepts real push services", () => {
    expect(ok("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(ok("https://updates.push.services.mozilla.com/wpush/v2/abc")).toBe(true);
    expect(ok("https://us-east-1.push.services.mozilla.com/x")).toBe(true);
    expect(ok("https://wns2-par02p.notify.windows.com/w/?token=x")).toBe(true);
    expect(ok("https://web.push.apple.com/Qabc")).toBe(true);
  });
  it("rejects internal, lookalike and credentialed hosts", () => {
    for (const e of [
      "https://push.example.com/x", "https://169.254.169.254/latest/meta-data", "https://localhost/x", "https://127.0.0.1/x",
      "https://fcm.googleapis.com.evil.com/x", "https://evilfcm.googleapis.com/x", "https://notify.windows.com/x",
      "https://evil.com/.push.apple.com", "https://user:pw@fcm.googleapis.com/x", "https://fcm.googleapis.com:8443/x", "https://evilpush.apple.com/x",
    ]) expect(ok(e), e).toBe(false);
  });
  it("applies to patch/unsubscribe too", () => {
    expect(patchSchema.safeParse({ endpoint: "https://169.254.169.254/x" }).success).toBe(false);
  });
});
