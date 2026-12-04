import { describe, expect, it } from "vitest";
import { isSafeKey, MAX_BYTES, parseRange, sniffMedia } from "./media-types";

const pad = (...b: number[]) => Uint8Array.from([...b, ...new Array(Math.max(0, 16 - b.length)).fill(0)]);
const txt = (s: string, at = 0) => {
  const u = new Uint8Array(16);
  [...s].forEach((c, i) => (u[at + i] = c.charCodeAt(0)));
  return u;
};
const withAt = (base: string, s: string, at: number) => {
  const u = txt(base);
  [...s].forEach((c, i) => (u[at + i] = c.charCodeAt(0)));
  return u;
};

describe("sniffMedia", () => {
  it("recognises real formats from magic bytes", () => {
    expect(sniffMedia(pad(0xff, 0xd8, 0xff, 0xe0))).toMatchObject({ kind: "IMAGE", mime: "image/jpeg" });
    expect(sniffMedia(pad(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toMatchObject({ mime: "image/png" });
    expect(sniffMedia(txt("GIF89a"))).toMatchObject({ mime: "image/gif" });
    expect(sniffMedia(withAt("RIFF", "WEBP", 8))).toMatchObject({ kind: "IMAGE", mime: "image/webp" });
    expect(sniffMedia(withAt("RIFF", "WAVE", 8))).toMatchObject({ kind: "AUDIO", mime: "audio/wav" });
    expect(sniffMedia(txt("OggS"))).toMatchObject({ mime: "audio/ogg" });
    expect(sniffMedia(txt("ID3"))).toMatchObject({ mime: "audio/mpeg" });
    expect(sniffMedia(txt("ftypM4A ", 4))).toMatchObject({ kind: "AUDIO", mime: "audio/mp4" });
    expect(sniffMedia(txt("ftypisom", 4))).toMatchObject({ kind: "VIDEO", mime: "video/mp4" });
    expect(sniffMedia(pad(0x1a, 0x45, 0xdf, 0xa3, ...Array.from("webm", (c) => c.charCodeAt(0))))).toMatchObject({ mime: "video/webm" });
  });
  it("rejects SVG, Windows executables, scripts, PDFs and tiny buffers regardless of name", () => {
    expect(sniffMedia(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(sniffMedia(new TextEncoder().encode('<?xml version="1.0"?><svg></svg>'))).toBeNull();
    expect(sniffMedia(pad(0x4d, 0x5a, 0x90, 0x00))).toBeNull(); // MZ: an .exe renamed .jpg
    expect(sniffMedia(new TextEncoder().encode("#!/bin/sh\necho hi\nrm -rf"))).toBeNull();
    expect(sniffMedia(new TextEncoder().encode("%PDF-1.7 something longer"))).toBeNull();
    expect(sniffMedia(pad(0xff, 0xd8))).toBeNull();
  });
  it("has the specified size limits", () => {
    expect(MAX_BYTES.AUDIO).toBe(40 * 1024 * 1024);
    expect(MAX_BYTES.VIDEO).toBe(100 * 1024 * 1024);
  });
});

describe("parseRange", () => {
  it("handles absent / unsupported headers as full", () => {
    expect(parseRange(null, 100)).toEqual({ type: "full" });
    expect(parseRange("items=0-5", 100)).toEqual({ type: "full" });
    expect(parseRange("bytes=0-1,5-6", 100)).toEqual({ type: "full" });
  });
  it("parses closed, open and suffix ranges", () => {
    expect(parseRange("bytes=0-9", 100)).toEqual({ type: "partial", start: 0, end: 9 });
    expect(parseRange("bytes=90-", 100)).toEqual({ type: "partial", start: 90, end: 99 });
    expect(parseRange("bytes=-10", 100)).toEqual({ type: "partial", start: 90, end: 99 });
    expect(parseRange("bytes=-500", 100)).toEqual({ type: "partial", start: 0, end: 99 });
    expect(parseRange("bytes=50-5000", 100)).toEqual({ type: "partial", start: 50, end: 99 });
  });
  it("flags unsatisfiable ranges", () => {
    expect(parseRange("bytes=100-", 100)).toEqual({ type: "invalid" });
    expect(parseRange("bytes=20-10", 100)).toEqual({ type: "invalid" });
    expect(parseRange("bytes=-", 100)).toEqual({ type: "invalid" });
    expect(parseRange("bytes=-0", 100)).toEqual({ type: "invalid" });
    expect(parseRange("bytes=0-1", 0)).toEqual({ type: "invalid" });
  });
});

describe("isSafeKey", () => {
  it("accepts generated keys only", () => {
    expect(isSafeKey("0123456789abcdef0123456789abcdef.jpg")).toBe(true);
    expect(isSafeKey("0123456789abcdef0123456789abcdef-t.webp")).toBe(true);
    expect(isSafeKey("../etc/passwd")).toBe(false);
    expect(isSafeKey("0123456789abcdef0123456789abcdef.svg")).toBe(false);
    expect(isSafeKey("a/0123456789abcdef0123456789abcdef.jpg")).toBe(false);
  });
});
