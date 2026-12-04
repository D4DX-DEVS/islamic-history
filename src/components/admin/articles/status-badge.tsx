import type { ArticleStatus } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL, STATUS_TONE } from "@/i18n/strings-admin-articles";

export const StatusBadge = ({ status }: { status: ArticleStatus }) => <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>;
