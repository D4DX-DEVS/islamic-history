import { describe, expect, it } from "vitest";
import { clientIp, trustedHops } from "./client-ip";

const h = (o: Record<string, string>) => new Headers(o);

describe("clientIp", () => {
  it("uses the last entry by default (appended by our proxy)", () => {
    expect(clientIp(h({ "x-forwarded-for": "9.9.9.9" }))).toBe("9.9.9.9");
  });
  it("ignores spoofed leading entries", () => {
    expect(clientIp(h({ "x-forwarded-for": "1.1.1.1, 2.2.2.2, 203.0.113.7" }), 1)).toBe("203.0.113.7");
  });
  it("honours multiple trusted hops", () => {
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6, 203.0.113.7, 10.0.0.1" }), 2)).toBe("203.0.113.7");
  });
  it("falls back to x-real-ip then local when the chain is too short or absent", () => {
    expect(clientIp(h({ "x-forwarded-for": "1.1.1.1", "x-real-ip": "5.5.5.5" }), 2)).toBe("5.5.5.5");
    expect(clientIp(h({ "x-real-ip": "5.5.5.5" }))).toBe("5.5.5.5");
    expect(clientIp(h({}))).toBe("local");
  });
  it("parses TRUSTED_PROXY_HOPS safely", () => {
    expect(trustedHops(undefined)).toBe(1);
    expect(trustedHops("2")).toBe(2);
    expect(trustedHops("abc")).toBe(1);
    expect(trustedHops("0")).toBe(1);
  });
});
