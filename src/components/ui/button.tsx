import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-bold transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-amber",
  {
    variants: {
      variant: {
        primary: "bg-brown text-amber-soft hover:bg-brown-900",
        accent: "bg-brown text-amber-soft hover:bg-brown-900",
        outline: "border-2 border-brown bg-brown text-amber-soft hover:bg-brown-900",
        ghost: "border border-cream-400 bg-transparent text-ink hover:bg-cream-200",
        danger: "bg-[#9B2C1F] text-white hover:bg-[#7F2218]",
        link: "min-h-0 px-0 text-brown-500 underline underline-offset-4",
      },
      size: {
        md: "min-h-12 px-5 text-base",
        sm: "min-h-11 px-4 text-sm",
        lg: "min-h-14 px-8 text-base",
        icon: "size-11 rounded-full",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof button> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, ...p }, ref) => {
    const C = asChild ? Slot : "button";
    return <C ref={ref} className={cn(button({ variant, size }), className)} {...p} />;
  },
);
Button.displayName = "Button";
