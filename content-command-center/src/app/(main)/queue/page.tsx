import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { EmptyState, PostRow } from "@/components/post-row";
import { getDb } from "@/lib/get-db";
import { formatLongDate, isoToKey } from "@/lib/time";
import { isChannel, isPillar, isStatus, type Post } from "@/lib/types";

export const metadata = { title: "Queue" };

const TABS = [
  { label: "All", status: "" },
  { label: "Ideas", status: "Idea" },
  { label: "Drafts", status: "Drafting" },
  { label: "Scheduled", status: "Scheduled" },
  { label: "Published", status: "Posted" },
] as const;

export default async function QueuePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const pillar = isPillar(params.pillar) ? params.pillar : null;
  const channel = isChannel(params.channel) ? params.channel : null;
  const status = isStatus(params.status) ? params.status : null;
  const q = (params.q ?? "").trim().toLowerCase();
  const avatars = Object.fromEntries(db.channels.map((item) => [item.key, item.avatarUrl]));
  const rows = db.posts
    .filter((post) => !pillar || post.pillar === pillar)
    .filter((post) => !channel || post.channels.includes(channel))
    .filter((post) => !status || post.status === status)
    .filter((post) => !q || post.title.toLowerCase().includes(q) || (post.body ?? "").toLowerCase().includes(q) || (post.hook ?? "").toLowerCase().includes(q))
    .sort((a, b) => (b.date ?? "0000").localeCompare(a.date ?? "0000"));
  const groups = groupByDay(rows);

  const draftHref = `/?compose=1${channel ? `&channel=${channel}` : ""}`;
  return (
    <div className="panels">
      <PageHeader
        title={status === "Drafting" ? "Drafts" : "Queue"}
        subtitle="Planned and published posts. A draft saved here is not queued or published in Buffer."
        action={{ href: draftHref, label: "New draft" }}
      />
      <div className="panel-tools">
        <form className="toolbar" method="get">
          {pillar ? <input type="hidden" name="pillar" value={pillar} /> : null}
          {channel ? <input type="hidden" name="channel" value={channel} /> : null}
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <input name="q" defaultValue={params.q ?? ""} placeholder="Search posts" type="search" />
          <button className="btn" type="submit">
            Search
          </button>
        </form>
        <div className="seg">
          {TABS.map((tab) => {
            const href = queueHref(tab.status, channel, pillar, params.q);
            const active = (status ?? "") === tab.status;
            return (
              <Link key={tab.label} href={href} className={active ? "active" : ""}>
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="panel">
          <EmptyState title="Nothing in this view" body="Try another channel or status. New drafts stay drafts until you schedule them in Buffer yourself." />
        </div>
      ) : (
        <div className="panel queue-panel">
          <div className="q-head">
            <span>Time</span>
            <span />
            <span>Post</span>
            <span>Status</span>
            <span>Pillar</span>
            <span>Impr.</span>
            <span>Rate</span>
          </div>
          {groups.map((group) => (
            <section key={group.key}>
              <h2 className="day-label">{group.label}</h2>
              {group.posts.map((post) => (
                <PostRow key={post.id} post={post} avatars={avatars} />
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function queueHref(status: string, channel: string | null, pillar: string | null, q: string | undefined) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (channel) params.set("channel", channel);
  if (pillar) params.set("pillar", pillar);
  if (q) params.set("q", q);
  const built = params.toString();
  return built ? `/queue?${built}` : "/queue";
}

function groupByDay(posts: Post[]) {
  const groups: { key: string; label: string; posts: Post[] }[] = [];
  for (const post of posts) {
    const key = isoToKey(post.date) ?? "none";
    const label = key === "none" ? "No date" : formatLongDate(key);
    const existing = groups.find((group) => group.key === key);
    if (existing) existing.posts.push(post);
    else groups.push({ key, label, posts: [post] });
  }
  return groups;
}
