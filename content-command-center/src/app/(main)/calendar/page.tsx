import { redirect } from "next/navigation";

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const next = new URLSearchParams();
  next.set("view", "calendar");
  if (params.month) next.set("cal", "month");
  if (params.channel) next.set("channel", params.channel);
  if (params.start) next.set("start", params.start);
  if (params.month) next.set("month", params.month);
  redirect(`/publish?${next.toString()}`);
}
