import { describe, it, expect } from "vitest";
import type { Question } from "./content/types";
import { isAnswered, moveItem, scoreQuestion, shuffledIndices, summarize } from "./quiz-scoring";

const L = (s: string) => ({ ml: s, en: s });
const mcq: Question = { id: "1", type: "MCQ", prompt: L("p"), options: [{ id: "a", text: L("A") }, { id: "b", text: L("B") }], correct: "a", explanation: L("e") };
const tf: Question = { id: "2", type: "TRUE_FALSE", prompt: L("p"), correct: false, explanation: L("e") };
const mp: Question = { id: "3", type: "MATCH_PAIRS", prompt: L("p"), pairs: [{ left: L("l0"), right: L("r0") }, { left: L("l1"), right: L("r1") }, { left: L("l2"), right: L("r2") }], explanation: L("e") };
const oe: Question = { id: "4", type: "ORDER_EVENTS", prompt: L("p"), items: [L("x"), L("y"), L("z")], explanation: L("e") };

describe("MCQ", () => {
  it("scores right and wrong", () => {
    expect(scoreQuestion(mcq, { type: "MCQ", optionId: "a" }).correct).toBe(true);
    expect(scoreQuestion(mcq, { type: "MCQ", optionId: "b" }).correct).toBe(false);
  });
  it("is unanswered for unknown option or missing answer", () => {
    expect(isAnswered(mcq, { type: "MCQ", optionId: "zzz" })).toBe(false);
    expect(isAnswered(mcq, undefined)).toBe(false);
    expect(scoreQuestion(mcq, undefined).correct).toBe(false);
  });
});
describe("TRUE_FALSE", () => {
  it("scores both ways", () => {
    expect(scoreQuestion(tf, { type: "TRUE_FALSE", value: false }).correct).toBe(true);
    expect(scoreQuestion(tf, { type: "TRUE_FALSE", value: true }).correct).toBe(false);
  });
  it("rejects mismatched answer type", () => {
    expect(isAnswered(tf, { type: "MCQ", optionId: "a" })).toBe(false);
    expect(scoreQuestion(tf, { type: "MCQ", optionId: "a" }).correct).toBe(false);
  });
});
describe("MATCH_PAIRS", () => {
  it("all correct", () => {
    expect(scoreQuestion(mp, { type: "MATCH_PAIRS", matches: { 0: 0, 1: 1, 2: 2 } })).toEqual({ correct: true, correctCount: 3, total: 3 });
  });
  it("partial counts but is not correct", () => {
    expect(scoreQuestion(mp, { type: "MATCH_PAIRS", matches: { 0: 0, 1: 2, 2: 1 } })).toEqual({ correct: false, correctCount: 1, total: 3 });
  });
  it("needs every left matched to be answered", () => {
    expect(isAnswered(mp, { type: "MATCH_PAIRS", matches: { 0: 0, 1: 1 } })).toBe(false);
    expect(isAnswered(mp, { type: "MATCH_PAIRS", matches: { 0: 0, 1: 1, 2: 2 } })).toBe(true);
  });
});
describe("ORDER_EVENTS", () => {
  it("correct order", () => expect(scoreQuestion(oe, { type: "ORDER_EVENTS", order: [0, 1, 2] }).correct).toBe(true));
  it("wrong order reports positions right", () => {
    expect(scoreQuestion(oe, { type: "ORDER_EVENTS", order: [1, 0, 2] })).toEqual({ correct: false, correctCount: 1, total: 3 });
  });
  it("incomplete order is unanswered and wrong", () => {
    expect(isAnswered(oe, { type: "ORDER_EVENTS", order: [0, 1] })).toBe(false);
    expect(scoreQuestion(oe, { type: "ORDER_EVENTS", order: [0, 1] }).correct).toBe(false);
  });
});
describe("summarize", () => {
  it("counts whole questions", () => {
    expect(summarize([{ correct: true, correctCount: 1, total: 1 }, { correct: false, correctCount: 1, total: 3 }, { correct: true, correctCount: 1, total: 1 }])).toEqual({ correct: 2, total: 3, percent: 67 });
  });
  it("handles empty", () => expect(summarize([])).toEqual({ correct: 0, total: 0, percent: 0 }));
});
describe("shuffle + move", () => {
  it("is a deterministic non-identity permutation", () => {
    for (let seed = 0; seed < 50; seed++) {
      const s = shuffledIndices(4, seed);
      expect([...s].sort()).toEqual([0, 1, 2, 3]);
      expect(s).not.toEqual([0, 1, 2, 3]);
      expect(shuffledIndices(4, seed)).toEqual(s);
    }
    expect(shuffledIndices(1, 1)).toEqual([0]);
  });
  it("moveItem swaps neighbours and ignores out of range", () => {
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    expect(moveItem([1, 2, 3], 2, 1)).toEqual([1, 2, 3]);
  });
});
