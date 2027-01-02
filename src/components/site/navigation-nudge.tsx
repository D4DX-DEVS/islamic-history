"use client";
import { useEffect, useReducer } from "react";

// Works around a React bug in the version bundled with Next 15 (vercel/next.js#86151, fixed by facebook/react#36134, which
// only ships with Next 16): under a loading.tsx boundary a finished navigation can be "forgotten", so the click seems to do
// nothing until any other state update happens. On this site that was the header clock, up to 15 seconds later.
// This component draws nothing. Each time a background request finishes it makes a few such empty updates, which lets a
// forgotten page appear at once. Delete it after upgrading to Next 16.
const AFTER_MS = [20, 80, 200, 500, 1200];

export function NavigationNudge() {
  const [, nudge] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (typeof PerformanceObserver === "undefined") return;
    let timers: number[] = [];
    const observer = new PerformanceObserver((list) => {
      if (!list.getEntries().some((e) => (e as PerformanceResourceTiming).initiatorType === "fetch")) return;
      timers.forEach(clearTimeout); // a newer request restarts the sequence, so bursts never pile up
      timers = AFTER_MS.map((ms) => window.setTimeout(nudge, ms));
    });
    observer.observe({ type: "resource" });
    return () => { observer.disconnect(); timers.forEach(clearTimeout); };
  }, []);
  return null;
}
