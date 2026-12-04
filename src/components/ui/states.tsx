import * as React from "react";
import { AlertTriangle, Inbox, Loader2 } from "lucide-react";
import { Card } from "./card";

// Loading / empty / error states.
export const LoadingState = ({ label }: { label: string }) => (
  <div role="status" className="flex items-center justify-center gap-3 p-10 text-brown-600">
    <Loader2 className="animate-spin" size={20} />
    {label}
  </div>
);

export const EmptyState = ({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) => (
  <Card className="flex flex-col items-center gap-2 p-10 text-center">
    <Inbox className="text-brown-500" size={32} />
    <b className="font-head text-lg">{title}</b>
    {hint && <p className="max-w-md text-sm text-brown-600">{hint}</p>}
    {action}
  </Card>
);

export const ErrorState = ({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) => (
  <Card role="alert" className="flex flex-col items-center gap-2 border-[#E4B0A6] bg-[#FBEAE6] p-10 text-center">
    <AlertTriangle className="text-[#9B2C1F]" size={32} />
    <b className="font-head text-lg">{title}</b>
    {hint && <p className="max-w-md text-sm">{hint}</p>}
    {action}
  </Card>
);
