import Link from "next/link";
import { ChannelDot, PillarChip, StatusChip } from "./bits";
import { engagementRate, formatNumber, formatPercent } from "@/lib/metrics";
import { formatShortDate, isoToKey } from "@/lib/time";
import type { Post } from "@/lib/types";

export function PostRow({ post }: { post: Post; avatars?: Record<string, string | null> }) {
  const preview = (post.body || post.hook || "").replace(/\s+/g, " ").trim();
  const published = post.status === "Posted" || post.status === "Follow-up";
  const rate = engagementRate(post);
  const channel = post.channels[0];
  return (
    <Link href={`/posts/${post.id}`} className="post-row">
      {channel ? <ChannelDot channel={channel} /> : <span className="cdot" />}
      <div>
        <div className="post-title">{post.title}</div>
        {preview && preview !== post.title ? <div className="post-preview">{preview}</div> : null}
        <div className="post-meta">
          <StatusChip status={post.status} />
          <PillarChip pillar={post.pillar} />
          <time>{formatShortDate(isoToKey(post.date))}</time>
        </div>
      </div>
      {published ? (
        <div className="post-metrics">
          <span>
            {formatNumber(post.impressions)}
            <small>Impr.</small>
          </span>
          <span>
            {formatNumber((post.reactions ?? 0) + (post.comments ?? 0) + (post.reposts ?? 0))}
            <small>Eng.</small>
          </span>
          <span>
            {formatPercent(rate.value)}
            <small>Rate</small>
          </span>
        </div>
      ) : null}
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
