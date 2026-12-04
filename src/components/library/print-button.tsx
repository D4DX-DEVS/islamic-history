"use client";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton({ label }: { label: string }) {
  return <Button type="button" onClick={() => window.print()}><Printer size={18} aria-hidden /> {label}</Button>;
}
