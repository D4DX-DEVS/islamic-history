"use client";
import { useEffect, useRef } from "react";

/**
 * Progressive enhancement for the /search filter form: when a filter (type chip, era box, length chip) changes, submit the
 * form right away so results update without hunting for the Apply button. Typing in the text box is not auto-submitted.
 * On phones the chips are one sideways-scrolling line, so each line first scrolls to its chosen chip.
 * Without JavaScript the form still works through the Apply / Search buttons.
 */
export function AutoSubmitOnChange() {
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const form = marker.current?.closest("form");
    if (!form) return;
    form.querySelectorAll<HTMLElement>(".chip-row").forEach((row) => {
      const chosen = row.querySelector("input:checked")?.closest("label");
      if (chosen) row.scrollLeft = chosen.offsetLeft - row.offsetLeft - 16;
    });
    const onChange = (e: Event) => {
      const t = e.target as HTMLInputElement | null;
      if (!t || t.name === "q") return;
      form.requestSubmit();
    };
    form.addEventListener("change", onChange);
    return () => form.removeEventListener("change", onChange);
  }, []);
  return <span ref={marker} hidden aria-hidden />;
}
