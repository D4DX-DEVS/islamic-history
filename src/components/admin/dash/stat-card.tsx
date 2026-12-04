import { Card } from "@/components/ui/card";

export function StatCard({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-semibold text-brown-600">{label}</p>
      <p className="mt-1 text-[30px] font-bold leading-tight text-brown">{value}</p>
      {note && <p className="mt-1 text-xs text-brown-600">{note}</p>}
    </Card>
  );
}

export function Panel({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Card className="p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-brown">{title}</h2>
        {action}
      </div>
      {children}
    </Card>
  );
}

export const Muted = ({ children }: { children: React.ReactNode }) => <p className="text-sm text-brown-600">{children}</p>;
