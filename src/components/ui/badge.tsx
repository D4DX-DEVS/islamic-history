import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badge = cva("inline-flex items-center rounded-full px-3 py-1 text-xs font-bold", {
  variants: {
    tone: {
      neutral: "bg-cream-100 text-brown",
      brand: "bg-brown text-cream",
      amber: "bg-amber text-ink",
      success: "bg-[#D8EBD3] text-[#1F4D1A]",
      danger: "bg-[#F8DAD3] text-[#7A1F13]",
      info: "bg-[#DCE6F5] text-[#1F3F73]",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export const Badge = ({ className, tone, ...p }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badge>) => (
  <span className={cn(badge({ tone }), className)} {...p} />
);
