"use client";
import { Toaster as Sonner } from "sonner";

export { toast } from "sonner";

export const Toaster = () => (
  <Sonner
    position="bottom-center"
    toastOptions={{ classNames: { toast: "!rounded-xl !border-cream-300 !bg-cream-50 !text-ink" } }}
  />
);
