import Image from "next/image";
import { cn } from "@/lib/utils";

/** "Powered by [logo] D4DX Innovations LLP", used in the site footer, the CMS sidebar and the CMS profile menu.
 *  The official logo sits on a small white rounded tile, as on the other D4DX products; colours come from the caller.
 *  `compact` (collapsed CMS rail) keeps only the logo visible; the words stay available to screen readers. */
export function PoweredBy({ className, nameClassName, compact = false, small = false }: { className?: string; nameClassName?: string; compact?: boolean; small?: boolean }) {
  return (
    <a
      href="https://d4dx.co"
      target="_blank"
      rel="noopener noreferrer"
      title="Powered by D4DX Innovations LLP"
      className={cn("group inline-flex items-center transition-colors", small ? "gap-1.5" : "gap-2", className, small && "text-[10.5px]")}
    >
      <span className={cn(compact && "sr-only")}>Powered by</span>
      <span className={cn("flex shrink-0 items-center justify-center bg-white", small ? "size-5 rounded-md p-[2px]" : "size-7 rounded-lg p-[3px]")}>
        <Image src="/brand/d4dx-logo.png" alt="" width={22} height={23} className="h-full w-full object-contain" />
      </span>
      <span className={cn("font-semibold", nameClassName, compact && "sr-only")}>D4DX Innovations LLP</span>
    </a>
  );
}
