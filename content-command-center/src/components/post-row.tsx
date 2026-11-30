import Link from "next/link";
import { ChannelDot, PillarChip, StatusChip } from "./bits";
import { engagementRate, formatNumber, formatPercent } from "@/lib/metrics";
import { formatTimeEt } from "@/lib/time";
import type { Post } from "@/lib/types";

export function PostRow({ post }: { post: Post; avatars?: Record<string, string | null> }) {
  const preview = (post.body || post.hook || "").replace(/\s+/g, " ").trim();
  const published = post.status === "Posted" || post.status === "Follow-up";
  const rate = engagementRate(post);
  const channel = post.channels[0];
  const clock = formatTimeEt(post.date)?.replace(" ET", "") ?? "—";
  return (
    <Link href={`/posts/${post.id}`} className="q-row">
      <time>{post.date ? clock : "—"}</time>
      {channel ? <ChannelDot channel={channel} /> : <span className="cdot" />}
      <div className="q-text">
        <div className="post-title">{post.title}</div>
        {preview && preview !== post.title ? <div className="post-preview">{preview}</div> : null}
      </div>
      <StatusChip status={post.status} />
      <span className="q-pillar">
        <PillarChip pillar={post.pillar} />
      </span>
      <span className="q-metric">{published ? formatNumber(post.impressions) : ""}</span>
      <span className="q-metric">{published ? formatPercent(rate.value) : ""}</span>
    </Link>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      <p>{body}</p>
    </div>
  );
}
