// Startup environment validation (MongoDB + DigitalOcean Spaces). env.ts parses process.env when first imported.
import { afterEach, describe, expect, it, vi } from "vitest";

const BASE = { MONGODB_URI: "mongodb://127.0.0.1:27017/x?replicaSet=rs0", SESSION_SECRET: "x".repeat(32), APP_URL: "http://localhost:3000" };
const SPACES = {
  DO_SPACES_KEY: "k", DO_SPACES_SECRET: "s", DO_SPACES_ENDPOINT: "https://sgp1.digitaloceanspaces.com", DO_SPACES_BUCKET: "ih-media",
  DO_SPACES_FOLDER: "islamic-history", DO_SPACES_CDN_ENDPOINT: "https://ih-media.sgp1.cdn.digitaloceanspaces.com",
};
const ALL = ["MONGODB_URI", "SESSION_SECRET", "APP_URL", "DATABASE_URL", ...Object.keys(SPACES)];

async function load(vars: Record<string, string>) {
  vi.resetModules();
  for (const k of ALL) vi.stubEnv(k, vars[k] ?? "");
  return import("./env");
}
afterEach(() => vi.unstubAllEnvs());

describe("env validation", () => {
  it("accepts MongoDB without Spaces (local uploads) and with a complete Spaces configuration", async () => {
    expect((await load(BASE)).integrations.spaces).toBe(false);
    expect((await load({ ...BASE, ...SPACES })).integrations.spaces).toBe(true);
    expect((await load({ ...BASE, MONGODB_URI: "mongodb+srv://u:p@cluster0.example.mongodb.net/ih" })).env.MONGODB_URI).toMatch(/^mongodb\+srv/);
  });
  it("requires a MongoDB connection string", async () => {
    await expect(load({ ...BASE, MONGODB_URI: "" })).rejects.toThrow(/MONGODB_URI/);
    await expect(load({ ...BASE, MONGODB_URI: "postgresql://x" })).rejects.toThrow(/MONGODB_URI/);
  });
  it("rejects a partial Spaces configuration, naming the missing variables but never printing values", async () => {
    const err = await load({ ...BASE, DO_SPACES_KEY: "AKIA-SECRET-VALUE", DO_SPACES_BUCKET: "ih-media" }).catch((e: Error) => e);
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toMatch(/DO_SPACES_SECRET/);
    expect((err as Error).message).toMatch(/DO_SPACES_CDN_ENDPOINT/);
    expect((err as Error).message).not.toContain("AKIA-SECRET-VALUE");
  });
  it("requires https endpoints and a valid bucket / folder", async () => {
    await expect(load({ ...BASE, ...SPACES, DO_SPACES_CDN_ENDPOINT: "http://cdn.example" })).rejects.toThrow(/DO_SPACES_CDN_ENDPOINT/);
    await expect(load({ ...BASE, ...SPACES, DO_SPACES_BUCKET: "Bad_Bucket" })).rejects.toThrow(/DO_SPACES_BUCKET/);
    await expect(load({ ...BASE, ...SPACES, DO_SPACES_FOLDER: "a b" })).rejects.toThrow(/DO_SPACES_FOLDER/);
  });
});
