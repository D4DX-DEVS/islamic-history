"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Clock } from "lucide-react";

const timeOf = () => new Intl.DateTimeFormat("ml-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date());

/** Strip above the site header: today's Hijri and Gregorian dates (from the server) and a clock. Opens the Hijri calendar. */
export function TopBar({ hijri, gregorian, time, label }: { hijri: string; gregorian: string; time: string; label: string }) {
  const [now, setNow] = useState(time);
  useEffect(() => {
    setNow(timeOf());
    const id = window.setInterval(() => setNow(timeOf()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="relative overflow-hidden bg-gradient-to-r from-[#4A1019] via-[#8F4A14] to-[#EBA544] text-cream-50">
      <svg aria-hidden viewBox="0 0 700 60" preserveAspectRatio="none" className="absolute inset-y-0 end-0 h-full w-1/2">
        <path d="M0 60C180 58 220 6 420 10S620 30 700 0V60Z" fill="#ffd58a" fillOpacity=".28" />
        <path d="M120 60C280 60 340 26 480 24S640 40 700 18V60Z" fill="#fff0c8" fillOpacity=".25" />
      </svg>
      <div className="relative mx-auto flex max-w-[1240px] px-4 sm:px-8">
        <Link
          href="/calendar"
          title={label}
          className="flex min-h-12 max-sm:min-h-11 max-sm:gap-2.5 max-sm:py-1 items-center gap-3 rounded-lg py-1.5 text-[12px] leading-snug focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-2 focus-visible:outline-amber sm:text-sm"
        >
          <CalendarDays size={24} strokeWidth={1.6} aria-hidden className="shrink-0 max-sm:size-5 text-amber-soft" />
          <span className="flex flex-col">
            <span className="font-semibold">{hijri}</span>
            <span className="flex flex-wrap items-center gap-x-1.5 text-cream-100">
              {gregorian}
              <span aria-hidden className="text-amber-soft/70">|</span>
              <Clock size={13} aria-hidden />
              <span suppressHydrationWarning>{now}</span>
            </span>
          </span>
        </Link>
      </div>
    </div>
  );
}
