import Link from "next/link";
import { ChannelFace, PillarChip, StatusChip } from "./bits";
import { engagementRate, formatNumber, formatPercent } from "@/lib/metrics";
import { formatShortDate, formatTimeEt, isoToKey } from "@/lib/time";
import type { Post } from "@/lib/types";

export function PostRow({ post, avatars }: { post: Post; avatars: Record<string, string | null> }) {
  const preview = (post.body || post.hook || "").replace(/\s+/g, " ").trim();
  const published = post.status === "Posted" || post.status === "Follow-up";
  const rate = engagementRate(post);
  const channel = post.channels[0];
  const media = (post.mediaFormat ?? "Text").toLowerCase();
  const thumb = post.mediaFormat === "Photo set" ? "IMG" : post.mediaFormat === "Carousel" ? "DOC" : post.mediaFormat === "Article" ? "DOC" : post.mediaFormat === "Image" ? "IMG" : "TXT";
  return (
    <Link href={`/posts/${post.id}`} className="post-row">
      {channel ? <ChannelFace channel={channel} avatarUrl={avatars[channel]} /> : <span className="avatar" style={{ background: "#a1a1aa" }}>?</span>}
      <div>
        <div className="post-title">{post.title}</div>
        {preview ? <div className="post-preview">{preview}</div> : null}
        <div className="post-meta">
          <StatusChip status={post.status} />
          <PillarChip pillar={post.pillar} />
          {post.mediaFormat ? <span className="chip">{post.mediaFormat}</span> : null}
          <time>
            {formatShortDate(isoToKey(post.date))}
            {formatTimeEt(post.date) ? ` · ${formatTimeEt(post.date)}` : ""}
          </time>
          {post.channels.length > 1 ? <span className="chip">+{post.channels.length - 1}</span> : null}
        </div>
      </div>
      <span className={`thumb ${media.split(" ")[0]}`} aria-hidden="true">
        {thumb}
      </span>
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
      ) : (
        <div />
      )}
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
