import { LoadingState } from "@/components/ui/states";
import { getMessages } from "@/i18n/server";

export default async function Loading() {
  const { t } = await getMessages();
  return <LoadingState label={t.states.loading} />;
}
