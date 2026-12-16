"use client";
import { useEffect, useRef } from "react";

/** Scroll container for the draft preview overlay. Its thin light-orange scrollbar stays invisible until the user scrolls,
 *  then fades out again. The page underneath (the CMS layout) is locked while the preview is open, so only this
 *  container scrolls and no grey page scrollbar shows beside it. */
export function PreviewScroll({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    const el = ref.current;
    let t: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      el?.setAttribute("data-scrolling", "");
      clearTimeout(t);
      t = setTimeout(() => el?.removeAttribute("data-scrolling"), 900);
    };
    el?.addEventListener("scroll", onScroll, { passive: true });
    return () => { root.style.overflow = prev; el?.removeEventListener("scroll", onScroll); clearTimeout(t); };
  }, []);
  return <div ref={ref} className={`autohide-scroll ${className ?? ""}`}>{children}</div>;
}
