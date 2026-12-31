"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Clock } from "lucide-react";

const timeOf = () => new Intl.DateTimeFormat("ml-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date());

/** Strip above the site header: today's date, a clock and the Hijri date (dates from the server), which open the Hijri
 *  calendar. One line on wide screens, two on narrower ones. `children` (login or account button) sits at the far end. */
export function TopBar({ hijri, gregorian, time, label, children }: { hijri: string; gregorian: string; time: string; label: string; children?: React.ReactNode }) {
  const [now, setNow] = useState(time);
  useEffect(() => {
    setNow(timeOf());
    const id = window.setInterval(() => setNow(timeOf()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="relative bg-gradient-to-r from-[#4A1019] via-[#8F4A14] to-[#EBA544] text-cream-50">
      <svg aria-hidden viewBox="0 0 700 60" preserveAspectRatio="none" className="absolute inset-y-0 end-0 h-full w-1/2">
        <path d="M0 60C180 58 220 6 420 10S620 30 700 0V60Z" fill="#ffd58a" fillOpacity=".28" />
        <path d="M120 60C280 60 340 26 480 24S640 40 700 18V60Z" fill="#fff0c8" fillOpacity=".25" />
      </svg>
      <div className="relative mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 sm:px-8">
        <Link
          href="/calendar"
          title={label}
          className="flex min-h-12 max-sm:gap-2.5 items-center gap-3 rounded-lg py-1.5 text-[12px] font-semibold leading-snug focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-2 focus-visible:outline-amber sm:text-sm"
        >
          <CalendarDays size={22} strokeWidth={1.6} aria-hidden className="shrink-0 max-sm:size-5 text-amber-soft" />
          <span className="flex flex-col lg:flex-row lg:items-center lg:gap-x-4">
            <span>{gregorian}</span>
            <span aria-hidden className="hidden h-4 w-px bg-amber-soft/60 lg:block" />
            <span className="flex flex-wrap items-center gap-x-2 lg:gap-x-4">
              <span className="inline-flex items-center gap-1.5 lg:gap-2.5">
                <Clock strokeWidth={1.6} aria-hidden className="size-[13px] shrink-0 text-amber-soft lg:size-5" />
                <span suppressHydrationWarning>{now}</span>
              </span>
              <span aria-hidden className="h-3 w-px bg-amber-soft/60 lg:h-4" />
              <span>{hijri}</span>
            </span>
          </span>
        </Link>
        {children}
      </div>
    </div>
  );
}
