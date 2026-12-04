"use client";
import { ArrowDown, ArrowUp, Check, X } from "lucide-react";
import { S } from "@/i18n/strings-reader";
import type { Locale } from "@/i18n/messages";
import { tr, type Question } from "@/lib/content/types";
import { moveItem, shuffledIndices, type Answer } from "@/lib/quiz-scoring";
import { cn } from "@/lib/utils";

type Q<T extends Question["type"]> = Extract<Question, { type: T }>;
type Base<T extends Question["type"]> = { q: Q<T>; draft: Answer | undefined; onChange: (a: Answer) => void; locked: boolean; locale: Locale };

const choice = (selected: boolean, state: "idle" | "right" | "wrong") =>
  cn(
    "flex min-h-12 w-full items-center gap-3 rounded-xl border-2 px-4 py-2 text-start text-base font-semibold transition-colors disabled:cursor-default",
    state === "right" ? "border-[#2F7A2A] bg-[#D8EBD3] text-[#1F4D1A]"
      : state === "wrong" ? "border-[#9B2C1F] bg-[#F8DAD3] text-[#7A1F13]"
      : selected ? "border-brown bg-cream-200" : "border-cream-400 bg-cream-50 hover:bg-cream-100",
  );

export function McqView({ q, draft, onChange, locked, locale }: Base<"MCQ">) {
  const sel = draft?.type === "MCQ" ? draft.optionId : undefined;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">{S[locale].quiz.pickOne}</legend>
      {q.options.map((o) => {
        const state = locked ? (o.id === q.correct ? "right" : o.id === sel ? "wrong" : "idle") : "idle";
        return (
          <button key={o.id} type="button" aria-pressed={sel === o.id} disabled={locked} onClick={() => onChange({ type: "MCQ", optionId: o.id })} className={choice(sel === o.id, state)}>
            <span aria-hidden className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2 border-brown", sel === o.id && "bg-brown")}>{sel === o.id && <span className="size-2 rounded-full bg-cream" />}</span>
            <span className="flex-1">{tr(o.text, locale)}</span>
            {locked && o.id === q.correct && <Check size={18} aria-hidden />}
            {locked && o.id === sel && o.id !== q.correct && <X size={18} aria-hidden />}
          </button>
        );
      })}
    </fieldset>
  );
}

export function TrueFalseView({ q, draft, onChange, locked, locale }: Base<"TRUE_FALSE">) {
  const t = S[locale].quiz;
  const sel = draft?.type === "TRUE_FALSE" ? draft.value : undefined;
  return (
    <fieldset className="grid grid-cols-2 gap-3">
      <legend className="sr-only">{t.trueFalseHint}</legend>
      {([true, false] as const).map((v) => {
        const state = locked ? (v === q.correct ? "right" : v === sel ? "wrong" : "idle") : "idle";
        return (
          <button key={String(v)} type="button" aria-pressed={sel === v} disabled={locked} onClick={() => onChange({ type: "TRUE_FALSE", value: v })} className={cn(choice(sel === v, state), "justify-center text-lg")}>
            {v ? t.true : t.false}
          </button>
        );
      })}
    </fieldset>
  );
}

export function MatchPairsView({ q, draft, onChange, locked, locale, seed }: Base<"MATCH_PAIRS"> & { seed: number }) {
  const t = S[locale].quiz;
  const matches = draft?.type === "MATCH_PAIRS" ? draft.matches : {};
  const rightOrder = shuffledIndices(q.pairs.length, seed);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-brown-600">{t.matchHint}</p>
      {q.pairs.map((p, i) => {
        const chosen = matches[i];
        const state = locked ? (chosen === i ? "right" : "wrong") : "idle";
        return (
          <div key={i} className={cn("flex flex-col gap-2 rounded-xl border-2 p-3 sm:flex-row sm:items-center", state === "right" ? "border-[#2F7A2A] bg-[#D8EBD3]" : state === "wrong" ? "border-[#9B2C1F] bg-[#F8DAD3]" : "border-cream-400 bg-cream-50")}>
            <label htmlFor={`mp-${q.id}-${i}`} className="flex-1 font-semibold">{tr(p.left, locale)}</label>
            <select
              id={`mp-${q.id}-${i}`} disabled={locked} value={chosen ?? ""}
              aria-label={`${t.matchFor}: ${tr(p.left, locale)}`}
              onChange={(e) => onChange({ type: "MATCH_PAIRS", matches: { ...matches, [i]: e.target.value === "" ? undefined : Number(e.target.value) } })}
              className="min-h-12 w-full rounded-xl border border-cream-400 bg-cream-50 px-3 text-base sm:w-56"
            >
              <option value="">{t.chooseMatch}</option>
              {rightOrder.map((ri) => <option key={ri} value={ri}>{tr(q.pairs[ri].right, locale)}</option>)}
            </select>
          </div>
        );
      })}
    </div>
  );
}

/** Keyboard-accessible ordering: up/down buttons (no drag required). `draft.order` holds original item indices in display order. */
export function OrderEventsView({ q, draft, onChange, locked, locale }: Base<"ORDER_EVENTS">) {
  const t = S[locale].quiz;
  const order = draft?.type === "ORDER_EVENTS" ? draft.order : q.items.map((_, i) => i);
  const move = (pos: number, d: number) => onChange({ type: "ORDER_EVENTS", order: moveItem(order, pos, d) });
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-brown-600">{t.orderHint}</p>
      <ol className="flex flex-col gap-2">
        {order.map((itemIdx, pos) => {
          const state = locked ? (itemIdx === pos ? "right" : "wrong") : "idle";
          return (
            <li key={itemIdx} className={cn("flex items-center gap-3 rounded-xl border-2 p-2 ps-3", state === "right" ? "border-[#2F7A2A] bg-[#D8EBD3]" : state === "wrong" ? "border-[#9B2C1F] bg-[#F8DAD3]" : "border-cream-400 bg-cream-50")}>
              <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-brown text-sm font-bold text-cream">{pos + 1}</span>
              <span className="flex-1 font-semibold"><span className="sr-only">{t.position} {pos + 1}: </span>{tr(q.items[itemIdx], locale)}</span>
              <button type="button" disabled={locked || pos === 0} onClick={() => move(pos, -1)} aria-label={`${t.moveUp}: ${tr(q.items[itemIdx], locale)}`} className="grid size-11 place-items-center rounded-xl border border-cream-400 hover:bg-cream-200 disabled:opacity-40"><ArrowUp size={18} aria-hidden /></button>
              <button type="button" disabled={locked || pos === order.length - 1} onClick={() => move(pos, 1)} aria-label={`${t.moveDown}: ${tr(q.items[itemIdx], locale)}`} className="grid size-11 place-items-center rounded-xl border border-cream-400 hover:bg-cream-200 disabled:opacity-40"><ArrowDown size={18} aria-hidden /></button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
