import { redirect } from "next/navigation";

export default async function QueuePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const next = new URLSearchParams();
  if (params.status === "Drafting") next.set("tab", "drafts");
  else if (params.status === "Posted") next.set("tab", "sent");
  if (params.channel) next.set("channel", params.channel);
  const built = next.toString();
  redirect(built ? `/publish?${built}` : "/publish");
}
