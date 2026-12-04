import { describe, expect, it, vi } from "vitest";

const user = { id: `rl-user-${Date.now()}` };
const other = { id: `rl-other-${Date.now()}` };
let current: { id: string } = user;
vi.mock("@/server/session", () => ({ getCurrentUser: async () => current, getAdminActor: async () => null }));
vi.mock("../session", () => ({ getCurrentUser: async () => current, getAdminActor: async () => null }));
vi.mock("@/auth", () => ({ signOut: vi.fn(), signIn: vi.fn(), auth: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: vi.fn() }), headers: async () => new Headers() }));

import { rateArticle, saveQuizAttempt } from "./account";

describe("per-user limits on rating and quiz attempts", () => {
  it("rateArticle: 60/min per user then RATE_LIMITED; other users unaffected", async () => {
    for (let i = 0; i < 60; i++) expect(await rateArticle({ slug: "no-such-article-rl", helpful: true })).toEqual({ ok: false, code: "NOT_FOUND" });
    expect(await rateArticle({ slug: "no-such-article-rl", helpful: true })).toEqual({ ok: false, code: "RATE_LIMITED" });
    current = other;
    expect(await rateArticle({ slug: "no-such-article-rl", helpful: true })).toEqual({ ok: false, code: "NOT_FOUND" });
    current = user;
  });
  it("saveQuizAttempt: 60/min per user then RATE_LIMITED", async () => {
    for (let i = 0; i < 60; i++) expect(await saveQuizAttempt({ quizSlug: "no-such-quiz-rl", score: 1, total: 1 })).toEqual({ ok: false, code: "NOT_FOUND" });
    expect(await saveQuizAttempt({ quizSlug: "no-such-quiz-rl", score: 1, total: 1 })).toEqual({ ok: false, code: "RATE_LIMITED" });
  });
});
