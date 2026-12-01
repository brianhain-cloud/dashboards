import { PublishScreen } from "@/components/publish-screen";
import { getDb } from "@/lib/get-db";
import { monthKeyFromDate, weekStartKey } from "@/lib/time";
import { isChannel } from "@/lib/types";

export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const channel = isChannel(params.channel) ? params.channel : null;
  const tab = params.tab === "drafts" || params.tab === "sent" ? params.tab : "queue";
  const view = params.view === "calendar" ? "calendar" : "list";
  const now = new Date();
  const weekStart = params.start && /^\d{4}-\d{2}-\d{2}$/.test(params.start) ? params.start : weekStartKey(now);
  const month = params.month && /^\d{4}-\d{2}$/.test(params.month) ? params.month : monthKeyFromDate(now);
  const posts = db.posts.filter((post) => !channel || post.channels.includes(channel));
  return <PublishScreen posts={posts} channel={channel} tab={tab} view={view} weekStart={weekStart} month={month} />;
}
