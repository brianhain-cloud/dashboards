import { randomUUID } from "crypto";
import type { ChannelKey, Database, Format, Goal, GoalKind, Hook, Pillar, Post, PostStatus, SourcePiece } from "./types";
import { isChannel, isPillar, isStatus } from "./types";
import { defaultChannels } from "./config";
import { DEFAULT_TAGLINE } from "./types";

export interface NotionBundle {
  posts: unknown;
  hooks: unknown;
  formats: unknown;
  goals: unknown;
  pillarPieces: unknown;
}

export function notionBundleToDb(bundle: NotionBundle, now = new Date()): Database {
  const formats = asArray(bundle.formats).map(mapFormat);
  const hooks = asArray(bundle.hooks).map(mapHook);
  const pieces = asArray(bundle.pillarPieces).map(mapPiece);
  const goals = asArray(bundle.goals).map(mapGoal);
  const posts = asArray(bundle.posts).map((row) => mapPost(row, now));
  return {
    version: 1,
    initialized: true,
    dataset: "notion",
    updatedAt: now.toISOString(),
    settings: {
      tagline: DEFAULT_TAGLINE,
      weeklyPostTarget: 2,
      ownerName: "Brian Hain",
    },
    posts,
    hooks,
    formats,
    goals,
    sourcePieces: pieces,
    inquiries: [],
    channels: defaultChannels(),
    snapshots: [],
    syncRuns: [],
  };
}

export function mergeNotion(db: Database, bundle: Partial<NotionBundle>, now = new Date()): { posts: number; hooks: number; formats: number; goals: number; pieces: number } {
  const counts = { posts: 0, hooks: 0, formats: 0, goals: 0, pieces: 0 };
  if (bundle.formats) {
    for (const row of asArray(bundle.formats).map(mapFormat)) {
      upsert(db.formats, row);
      counts.formats += 1;
    }
  }
  if (bundle.hooks) {
    for (const row of asArray(bundle.hooks).map(mapHook)) {
      upsert(db.hooks, row);
      counts.hooks += 1;
    }
  }
  if (bundle.pillarPieces) {
    for (const row of asArray(bundle.pillarPieces).map(mapPiece)) {
      upsert(db.sourcePieces, row);
      counts.pieces += 1;
    }
  }
  if (bundle.goals) {
    for (const row of asArray(bundle.goals).map(mapGoal)) {
      const existing = db.goals.find((goal) => goal.id === row.id);
      if (existing) {
        existing.name = row.name;
        existing.order = row.order;
        existing.period = row.period;
        existing.target = row.target;
        existing.due = row.due;
        existing.pillars = row.pillars;
        existing.note = row.note;
        existing.howItUpdates = row.howItUpdates;
        existing.kind = row.kind;
        if (existing.manualCount == null) existing.manualCount = row.manualCount;
      } else {
        db.goals.push(row);
      }
      counts.goals += 1;
    }
  }
  if (bundle.posts) {
    for (const row of asArray(bundle.posts).map((item) => mapPost(item, now))) {
      const existing = db.posts.find((post) => post.id === row.id || (row.notionId && post.notionId === row.notionId));
      if (!existing) {
        db.posts.push(row);
      } else {
        const impact = existing.impact;
        const ease = existing.ease;
        const bufferPostId = existing.bufferPostId ?? row.bufferPostId;
        const bufferIdeaId = existing.bufferIdeaId;
        Object.assign(existing, row, {
          impact: row.impact ?? impact,
          ease: row.ease ?? ease,
          bufferPostId,
          bufferIdeaId,
          networkEngagementRate: existing.networkEngagementRate,
        });
      }
      counts.posts += 1;
    }
  }
  db.updatedAt = now.toISOString();
  return counts;
}

function upsert<T extends { id: string }>(list: T[], row: T) {
  const index = list.findIndex((item) => item.id === row.id);
  if (index === -1) list.push(row);
  else list[index] = row;
}

function asArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => item && typeof item === "object") as Record<string, unknown>[];
}

function mapPost(row: Record<string, unknown>, now: Date): Post {
  const notionId = stringOrNull(row.notion_id);
  const created = stringOrNull(row.created_time) ?? now.toISOString();
  const updated = stringOrNull(row.last_edited) ?? created;
  return {
    id: notionId ?? randomUUID(),
    notionId,
    title: stringOrNull(row.title) ?? "Untitled",
    body: stringOrNull(row.draft_text) ?? "",
    date: stringOrNull(row.date),
    channels: channelsOf(row.channel),
    pillar: pillarOf(row.pillar),
    mediaFormat: stringOrNull(row.format),
    formatId: firstId(row.format_used_ids),
    hookId: firstId(row.hook_used_ids),
    hook: stringOrNull(row.hook),
    status: statusOf(row.status),
    impressions: numberOrNull(row.reach_impressions),
    reach: numberOrNull(row.reach),
    reactions: numberOrNull(row.reactions),
    comments: numberOrNull(row.comments),
    reposts: numberOrNull(row.reposts),
    networkEngagementRate: null,
    url: stringOrNull(row.url),
    impact: numberOrNull(row.impact),
    ease: numberOrNull(row.ease),
    notes: stringOrNull(row.notes),
    firstComment: stringOrNull(row.first_comment),
    funnelCta: stringOrNull(row.funnel_cta),
    source: stringOrNull(row.source),
    repurposed: row.repurposed === true,
    followUpDate: stringOrNull(row.follow_up_date),
    bufferPostId: stringOrNull(row.buffer_post_id),
    bufferIdeaId: null,
    notionUrl: stringOrNull(row.notion_url),
    sourcePieceIds: stringList(row.source_piece_ids),
    composeGroupId: null,
    createdAt: created,
    updatedAt: updated,
    sample: false,
  };
}

function mapHook(row: Record<string, unknown>): Hook {
  const notionId = stringOrNull(row.notion_id);
  return {
    id: notionId ?? randomUUID(),
    notionId,
    text: stringOrNull(row.hook) ?? "",
    hookType: stringOrNull(row.hook_type),
    pattern: stringOrNull(row.pattern),
    notes: stringOrNull(row.notes),
    notionUrl: stringOrNull(row.notion_url),
    sample: false,
  };
}

function mapFormat(row: Record<string, unknown>): Format {
  const notionId = stringOrNull(row.notion_id);
  return {
    id: notionId ?? randomUUID(),
    notionId,
    name: stringOrNull(row.format) ?? "Untitled format",
    description: stringOrNull(row.description) ?? "",
    bestFor: pillarsOf(row.best_for),
    notionUrl: stringOrNull(row.notion_url),
    sample: false,
  };
}

function mapGoal(row: Record<string, unknown>): Goal {
  const notionId = stringOrNull(row.notion_id);
  const name = stringOrNull(row.goal) ?? "Goal";
  const kind = goalKind(name);
  return {
    id: notionId ?? randomUUID(),
    notionId,
    name,
    order: numberOrNull(row.order) ?? 0,
    period: stringOrNull(row.period) ?? "",
    target: numberOrNull(row.target) ?? 0,
    manualCount: numberOrNull(row.manual_count),
    useManual: kind !== "linkedin_posts" && kind !== "inquiries",
    due: stringOrNull(row.due),
    pillars: pillarsOf(row.pillars),
    note: stringOrNull(row.note) ?? "",
    howItUpdates: stringOrNull(row.how_it_updates) ?? "",
    kind,
    sample: false,
  };
}

function mapPiece(row: Record<string, unknown>): SourcePiece {
  const notionId = stringOrNull(row.notion_id);
  return {
    id: notionId ?? randomUUID(),
    notionId,
    title: stringOrNull(row.source) ?? "Untitled source",
    author: stringOrNull(row.author),
    type: stringOrNull(row.type),
    pillar: pillarOf(row.pillar),
    published: stringOrNull(row.published),
    url: stringOrNull(row.url),
    targetPosts: numberOrNull(row.target_posts),
    notes: stringOrNull(row.notes),
    notionUrl: stringOrNull(row.notion_url),
    sample: false,
  };
}

export function goalKind(name: string): GoalKind {
  const lower = name.toLowerCase();
  if (lower.includes("linkedin")) return "linkedin_posts";
  if (lower.includes("inquir")) return "inquiries";
  if (lower.includes("athletic") || lower.includes("substack") || lower.includes("issue")) return "substack_issues";
  return "custom";
}

function channelsOf(value: unknown): ChannelKey[] {
  const raw = Array.isArray(value) ? value : typeof value === "string" ? splitList(value) : [];
  const mapped = raw.map((item) => normalizeChannel(String(item))).filter((item): item is ChannelKey => !!item);
  return [...new Set(mapped)];
}

export function normalizeChannel(value: string): ChannelKey | null {
  const text = value.trim().toLowerCase();
  if (text === "linkedin") return "LinkedIn";
  if (text === "x" || text === "twitter") return "X";
  if (text === "threads") return "Threads";
  if (text === "instagram" || text === "ig") return "Instagram";
  if (text === "substack") return "Substack";
  const trimmed = value.trim();
  return isChannel(trimmed) ? trimmed : null;
}

function pillarOf(value: unknown): Pillar | null {
  if (typeof value !== "string") return null;
  return isPillar(value) ? value : null;
}

function pillarsOf(value: unknown): Pillar[] {
  if (Array.isArray(value)) return value.map((item) => pillarOf(item)).filter((item): item is Pillar => !!item);
  if (typeof value === "string") {
    const parsed = parseMaybeJson(value);
    if (Array.isArray(parsed)) return pillarsOf(parsed);
    return splitList(value).map((item) => pillarOf(item)).filter((item): item is Pillar => !!item);
  }
  return [];
}

export function statusOf(value: unknown): PostStatus {
  if (typeof value !== "string") return "Idea";
  const text = value.trim().toLowerCase().replace(/_/g, "-");
  if (text === "posted" || text === "sent" || text === "published") return "Posted";
  if (text === "idea") return "Idea";
  if (text === "draft" || text === "drafting" || text === "needs-approval") return "Drafting";
  if (text === "scheduled" || text === "sending") return "Scheduled";
  if (text === "follow-up" || text === "followup" || text === "follow up") return "Follow-up";
  return isStatus(value) ? value : "Idea";
}

function firstId(value: unknown): string | null {
  const list = stringList(value);
  return list[0] ?? null;
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string" && item.length > 0);
}

function splitList(value: string): string[] {
  return value.split(/[;,|]/).map((item) => item.trim()).filter(Boolean);
}

function parseMaybeJson(value: string): unknown {
  const trimmed = value.trim();
  if (!trimmed.startsWith("[") && !trimmed.startsWith("{")) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

function stringOrNull(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function numberOrNull(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value.replace(/,/g, ""));
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}
