import { LoadingState } from "@/components/ui/states";
import { getMessages } from "@/i18n/server";

export default async function Loading() {
  const { t } = await getMessages();
  // Full-height so the footer stays below the fold while the page loads.
  return <div className="min-h-[110vh]"><LoadingState label={t.states.loading} /></div>;
}
