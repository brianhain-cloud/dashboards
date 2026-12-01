import { randomUUID } from "crypto";
import type { BufferClient, BufferIdea, BufferPost } from "./buffer/client";
import { metricValue } from "./buffer/client";
import type { ChannelKey, Database, Post, PostStatus } from "./types";
import { zonedKey } from "./time";
import { statusOf } from "./notion";

export interface SyncSummary {
  ok: boolean;
  message: string;
  postsUpserted: number;
  ideasUpserted: number;
}

const SERVICE_TO_CHANNEL: Record<string, ChannelKey> = {
  linkedin: "LinkedIn",
  twitter: "X",
  threads: "Threads",
  instagram: "Instagram",
  substack: "Substack",
};

export async function syncFromBuffer(db: Database, client: BufferClient, now = new Date()): Promise<SyncSummary> {
  const channels = await client.listChannels();
  for (const remote of channels) {
    const key = SERVICE_TO_CHANNEL[remote.service] ?? null;
    if (!key) continue;
    const local = db.channels.find((channel) => channel.bufferChannelId === remote.id || channel.key === key);
    if (!local) continue;
    local.bufferChannelId = remote.id;
    local.name = remote.displayName || remote.name || local.name;
    local.handle = remote.name || local.handle;
    local.avatarUrl = remote.avatar || local.avatarUrl;
    local.connected = !remote.isDisconnected;
    if (key === "Instagram" || key === "Substack") {
      local.manual = true;
    }
  }

  const remotePosts = await client.listPosts();
  let postsUpserted = 0;
  for (const remote of remotePosts) {
    upsertBufferPost(db, remote, now);
    postsUpserted += 1;
  }

  let ideasUpserted = 0;
  try {
    const ideas = await client.listIdeas();
    for (const idea of ideas) {
      if (upsertBufferIdea(db, idea, now)) ideasUpserted += 1;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Ideas could not be read.";
    db.syncRuns.unshift(run(now, false, `Posts synced. Ideas failed: ${message}`, postsUpserted, 0, []));
    db.syncRuns = db.syncRuns.slice(0, 30);
    return { ok: false, message: `Posts synced. Ideas failed: ${message}`, postsUpserted, ideasUpserted: 0 };
  }

  const aggregates: Database["syncRuns"][number]["aggregates"] = [];
  const end = now.toISOString();
  const start = new Date(now.getTime() - 30 * 86_400_000).toISOString();
  try {
    const all = await client.aggregatedMetrics(start, end);
    aggregates.push({ label: "Last 30 days · all channels", metrics: all.metrics.map(slim) });
    for (const channel of db.channels) {
      if (!channel.bufferChannelId || channel.manual) continue;
      const one = await client.aggregatedMetrics(start, end, [channel.bufferChannelId]);
      aggregates.push({ label: `Last 30 days · ${channel.key}`, metrics: one.metrics.map(slim) });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Aggregates unavailable.";
    aggregates.push({ label: "Aggregates", metrics: [{ type: "error", value: 0, unit: message }] });
  }

  const message = `Synced ${postsUpserted} Buffer posts and ${ideasUpserted} new ideas.`;
  db.syncRuns.unshift(run(now, true, message, postsUpserted, ideasUpserted, aggregates));
  db.syncRuns = db.syncRuns.slice(0, 30);
  return { ok: true, message, postsUpserted, ideasUpserted };
}

function slim(metric: { type: string; value: number; unit: string }) {
  return { type: metric.type, value: metric.value, unit: metric.unit };
}

function run(
  now: Date,
  ok: boolean,
  message: string,
  postsUpserted: number,
  ideasUpserted: number,
  aggregates: Database["syncRuns"][number]["aggregates"],
): Database["syncRuns"][number] {
  const finished = new Date().toISOString();
  return {
    id: randomUUID(),
    startedAt: now.toISOString(),
    finishedAt: finished,
    ok,
    message,
    postsUpserted,
    ideasUpserted,
    aggregates,
  };
}

function upsertBufferPost(db: Database, remote: BufferPost, now: Date) {
  const channel = db.channels.find((item) => item.bufferChannelId === remote.channelId);
  const key = channel?.key ?? SERVICE_TO_CHANNEL[remote.channelService ?? ""] ?? null;
  let post = db.posts.find((item) => item.bufferPostId === remote.id);
  const status = bufferStatus(remote.status);
  const impressions = metricValue(remote.metrics, "impressions");
  const reach = metricValue(remote.metrics, "reach");
  const reactions = metricValue(remote.metrics, "reactions");
  const comments = metricValue(remote.metrics, "comments");
  const reposts = metricValue(remote.metrics, "reposts");
  const networkEngagementRate = metricValue(remote.metrics, "engagementRate");
  if (!post) {
    post = blankPost(remote, key, status, now);
    db.posts.push(post);
  } else if (post.source === "Buffer sync" || post.source === "Buffer draft") {
    post.status = status;
    if (!post.date) post.date = remote.sentAt ?? remote.dueAt ?? post.date;
    if (remote.externalLink) post.url = remote.externalLink;
  } else {
    if (status === "Posted" || status === "Scheduled" || status === "Drafting") {
      if (post.status === "Idea" || post.status === "Drafting") post.status = status;
    }
    if (!post.url && remote.externalLink) post.url = remote.externalLink;
    if (!post.date) post.date = remote.sentAt ?? remote.dueAt;
  }
  if (remote.metrics) {
    if (impressions != null) post.impressions = impressions;
    if (reach != null) post.reach = reach;
    if (reactions != null) post.reactions = reactions;
    if (comments != null) post.comments = comments;
    if (reposts != null) post.reposts = reposts;
    if (networkEngagementRate != null) post.networkEngagementRate = networkEngagementRate;
  }
  post.bufferPostId = remote.id;
  post.updatedAt = now.toISOString();
  if (remote.metrics && (impressions != null || reactions != null)) {
    const day = zonedKey(now);
    const id = `${post.id}:${day}`;
    const snapshot = {
      id,
      postId: post.id,
      day,
      impressions: post.impressions,
      reach: post.reach,
      reactions: post.reactions,
      comments: post.comments,
      reposts: post.reposts,
      networkEngagementRate: post.networkEngagementRate,
    };
    const index = db.snapshots.findIndex((item) => item.id === id);
    if (index === -1) db.snapshots.push(snapshot);
    else db.snapshots[index] = snapshot;
  }
}

function upsertBufferIdea(db: Database, idea: BufferIdea, now: Date): boolean {
  if (db.posts.some((post) => post.bufferIdeaId === idea.id)) return false;
  const title = (idea.title || idea.text || "Untitled idea").split("\n")[0].slice(0, 140);
  const existing = db.posts.find((post) => post.status === "Idea" && post.title.trim().toLowerCase() === title.trim().toLowerCase());
  if (existing) {
    existing.bufferIdeaId = idea.id;
    return false;
  }
  db.posts.push({
    id: randomUUID(),
    notionId: null,
    title,
    body: idea.text ?? "",
    date: null,
    channels: [],
    pillar: null,
    mediaFormat: null,
    formatId: null,
    hookId: null,
    hook: null,
    status: "Idea",
    impressions: null,
    reach: null,
    reactions: null,
    comments: null,
    reposts: null,
    networkEngagementRate: null,
    url: null,
    impact: null,
    ease: null,
    notes: null,
    firstComment: null,
    funnelCta: null,
    source: "Buffer",
    repurposed: false,
    followUpDate: null,
    bufferPostId: null,
    bufferIdeaId: idea.id,
    notionUrl: null,
    sourcePieceIds: [],
    composeGroupId: null,
    createdAt: idea.createdAt ?? now.toISOString(),
    updatedAt: now.toISOString(),
    sample: false,
  });
  return true;
}

function blankPost(remote: BufferPost, key: ChannelKey | null, status: PostStatus, now: Date): Post {
  const title = remote.text.split("\n").find((line) => line.trim())?.slice(0, 140) || "Untitled";
  return {
    id: randomUUID(),
    notionId: null,
    title,
    body: remote.text,
    date: remote.sentAt ?? remote.dueAt ?? remote.createdAt,
    channels: key ? [key] : [],
    pillar: null,
    mediaFormat: null,
    formatId: null,
    hookId: null,
    hook: null,
    status,
    impressions: null,
    reach: null,
    reactions: null,
    comments: null,
    reposts: null,
    networkEngagementRate: null,
    url: remote.externalLink,
    impact: null,
    ease: null,
    notes: null,
    firstComment: null,
    funnelCta: null,
    source: "Buffer sync",
    repurposed: false,
    followUpDate: null,
    bufferPostId: remote.id,
    bufferIdeaId: null,
    notionUrl: null,
    sourcePieceIds: [],
    composeGroupId: null,
    createdAt: remote.createdAt ?? now.toISOString(),
    updatedAt: now.toISOString(),
    sample: false,
  };
}

function bufferStatus(status: string): PostStatus {
  return statusOf(status === "sent" ? "Posted" : status === "draft" || status === "needs_approval" || status === "error" ? "Drafting" : status);
}
