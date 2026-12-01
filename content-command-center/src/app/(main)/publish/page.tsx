import { PublishScreen } from "@/components/publish-screen";
import { getDb } from "@/lib/get-db";
import { monthKeyFromDate, zonedKey } from "@/lib/time";
import { isChannel, isPillar } from "@/lib/types";

export const metadata = { title: "Publish" };

export default async function PublishPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const channel = isChannel(params.channel) ? params.channel : null;
  const pillar = isPillar(params.pillar) ? params.pillar : null;
  const tab = params.tab === "drafts" || params.tab === "sent" ? params.tab : "queue";
  const view = params.view === "calendar" ? "calendar" : params.view === "board" ? "board" : "list";
  const cal = params.cal === "month" ? "month" : "week";
  const now = new Date();
  const anchor = params.start && /^\d{4}-\d{2}-\d{2}$/.test(params.start) ? params.start : zonedKey(now);
  const month = params.month && /^\d{4}-\d{2}$/.test(params.month) ? params.month : monthKeyFromDate(now);
  const last = db.syncRuns[0];
  return (
    <PublishScreen
      posts={channel ? db.posts.filter((post) => post.channels.includes(channel)) : db.posts}
      channel={channel}
      tab={tab}
      view={view}
      cal={cal}
      anchor={anchor}
      month={month}
      more={params.more === "1"}
      pillar={pillar}
      owner={db.settings.ownerName}
      syncLabel={last ? last.message : "Not synced with Buffer yet"}
    />
  );
}
