import { Badge } from "@/components/ui/badge";
// Marks sample content (FRD §9 / brief §9: never present invented content as verified).
export const DemoBadge = ({ label = "DEMO" }: { label?: string }) => <Badge tone="amber" title="Sample content — not verified history">{label}</Badge>;
