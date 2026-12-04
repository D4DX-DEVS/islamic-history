// Pure quiz scoring + shuffling (FR-48/49). No React, no I/O. Relative imports so vitest needs no alias config.
import type { Question } from "./content/types";

export type Answer =
  | { type: "MCQ"; optionId: string }
  | { type: "TRUE_FALSE"; value: boolean }
  /** matches[leftIndex] = index of the pair whose RIGHT side the learner chose (correct when equal to leftIndex). */
  | { type: "MATCH_PAIRS"; matches: Record<number, number | undefined> }
  /** order = original item indices (items are stored in correct order) in the sequence the learner chose. */
  | { type: "ORDER_EVENTS"; order: number[] };

export type QuestionResult = { correct: boolean; correctCount: number; total: number };

/** True when the learner has given an answer that can be checked. */
export function isAnswered(q: Question, a: Answer | undefined): boolean {
  if (!a || a.type !== q.type) return false;
  switch (q.type) {
    case "MCQ": return a.type === "MCQ" && q.options.some((o) => o.id === a.optionId);
    case "TRUE_FALSE": return a.type === "TRUE_FALSE" && typeof a.value === "boolean";
    case "MATCH_PAIRS": {
      if (a.type !== "MATCH_PAIRS") return false;
      return q.pairs.every((_, i) => typeof a.matches[i] === "number");
    }
    case "ORDER_EVENTS": return a.type === "ORDER_EVENTS" && a.order.length === q.items.length;
  }
}

function unitCount(q: Question): number {
  return q.type === "MATCH_PAIRS" ? q.pairs.length : q.type === "ORDER_EVENTS" ? q.items.length : 1;
}

export function scoreQuestion(q: Question, a: Answer | undefined): QuestionResult {
  if (!a || a.type !== q.type) return { correct: false, correctCount: 0, total: unitCount(q) };
  switch (q.type) {
    case "MCQ": {
      const ok = a.type === "MCQ" && a.optionId === q.correct;
      return { correct: ok, correctCount: ok ? 1 : 0, total: 1 };
    }
    case "TRUE_FALSE": {
      const ok = a.type === "TRUE_FALSE" && a.value === q.correct;
      return { correct: ok, correctCount: ok ? 1 : 0, total: 1 };
    }
    case "MATCH_PAIRS": {
      const m = a.type === "MATCH_PAIRS" ? a.matches : {};
      const n = q.pairs.filter((_, i) => m[i] === i).length;
      return { correct: n === q.pairs.length, correctCount: n, total: q.pairs.length };
    }
    case "ORDER_EVENTS": {
      const o = a.type === "ORDER_EVENTS" ? a.order : [];
      const n = q.items.filter((_, i) => o[i] === i).length; // items in the right position
      return { correct: o.length === q.items.length && n === q.items.length, correctCount: n, total: q.items.length };
    }
  }
}

/** Quiz score counts whole questions: a question is right only if fully right. */
export function summarize(results: QuestionResult[]): { correct: number; total: number; percent: number } {
  const total = results.length;
  const correct = results.filter((r) => r.correct).length;
  return { correct, total, percent: total === 0 ? 0 : Math.round((correct / total) * 100) };
}

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic shuffle of indices 0..n-1. For n > 1 the result is never the identity (so ordering starts "wrong"). */
export function shuffledIndices(n: number, seed: number): number[] {
  const idx = Array.from({ length: n }, (_, i) => i);
  if (n < 2) return idx;
  const rnd = mulberry32(seed);
  for (let attempt = 0; attempt < 8; attempt++) {
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    if (idx.some((v, i) => v !== i)) return idx;
  }
  return [...idx.slice(1), idx[0]]; // rotate: guaranteed non-identity fallback
}

/** Move the element at `from` by `delta` (-1 up / +1 down). Returns a new array; out-of-range is a no-op. */
export function moveItem<T>(list: T[], from: number, delta: number): T[] {
  const to = from + delta;
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
