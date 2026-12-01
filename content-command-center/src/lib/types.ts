export const TIMEZONE = "America/New_York";

export const PILLARS = ["Body", "Business", "Room", "Personal"] as const;
export type Pillar = (typeof PILLARS)[number];

export const POST_STATUSES = ["Idea", "Drafting", "Scheduled", "Posted", "Follow-up"] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export const CHANNELS = ["LinkedIn", "X", "Threads", "Instagram", "Substack"] as const;
export type ChannelKey = (typeof CHANNELS)[number];

export const BUFFER_CHANNELS: ChannelKey[] = ["LinkedIn", "X", "Threads"];

export const DEFAULT_TAGLINE =
  "I help wellness founders and operators run their bodies and businesses like athletes. Two posts a week. Two inquiries by Q2 2027.";

export interface Post {
  id: string;
  notionId: string | null;
  title: string;
  body: string;
  /** ISO-8601 UTC. Null when the idea has no date. */
  date: string | null;
  channels: ChannelKey[];
  pillar: Pillar | null;
  /** Media shape from Notion's Format field: Text, Image, Photo set, Carousel, … */
  mediaFormat: string | null;
  /** Id of a structural format (Moment to lesson, Research breakdown, …). */
  formatId: string | null;
  hookId: string | null;
  hook: string | null;
  status: PostStatus;
  /** Notion "Impressions" (exported as reach_impressions). */
  impressions: number | null;
  /** Notion "Reach". Separate from impressions. */
  reach: number | null;
  reactions: number | null;
  comments: number | null;
  reposts: number | null;
  /** Buffer's engagementRate (0–100) when a sync returned one. */
  networkEngagementRate: number | null;
  url: string | null;
  impact: number | null;
  ease: number | null;
  notes: string | null;
  firstComment: string | null;
  funnelCta: string | null;
  source: string | null;
  repurposed: boolean;
  followUpDate: string | null;
  bufferPostId: string | null;
  bufferIdeaId: string | null;
  notionUrl: string | null;
  sourcePieceIds: string[];
  composeGroupId: string | null;
  /** Ideas board column. Missing means the board derives one. */
  boardColumn?: "unassigned" | "todo" | "progress" | "done" | null;
  createdAt: string;
  updatedAt: string;
  /** True only on rows in the sample dataset. */
  sample: boolean;
}

export interface Hook {
  id: string;
  notionId: string | null;
  text: string;
  hookType: string | null;
  pattern: string | null;
  notes: string | null;
  notionUrl: string | null;
  sample: boolean;
}

export interface Format {
  id: string;
  notionId: string | null;
  name: string;
  description: string;
  bestFor: Pillar[];
  notionUrl: string | null;
  sample: boolean;
}

export type GoalKind = "linkedin_posts" | "substack_issues" | "inquiries" | "custom";

export interface Goal {
  id: string;
  notionId: string | null;
  name: string;
  order: number;
  period: string;
  target: number;
  manualCount: number | null;
  /** When true, progress is manualCount. LinkedIn posts always count themselves. */
  useManual: boolean;
  due: string | null;
  pillars: Pillar[];
  note: string;
  howItUpdates: string;
  kind: GoalKind;
  sample: boolean;
}

export interface SourcePiece {
  id: string;
  notionId: string | null;
  title: string;
  author: string | null;
  type: string | null;
  pillar: Pillar | null;
  /** Calendar date (YYYY-MM-DD) or null. */
  published: string | null;
  url: string | null;
  targetPosts: number | null;
  notes: string | null;
  notionUrl: string | null;
  sample: boolean;
}

export type InquiryKind = "speaking" | "advisory";
export type InquiryStatus = "new" | "talking" | "booked" | "passed";

export interface Inquiry {
  id: string;
  date: string;
  name: string;
  kind: InquiryKind;
  status: InquiryStatus;
  notes: string;
  sample: boolean;
}

export interface ChannelRecord {
  id: string;
  key: ChannelKey;
  service: string;
  bufferChannelId: string | null;
  name: string;
  handle: string | null;
  avatarUrl: string | null;
  connected: boolean;
  /** Instagram and Substack are logged here. They are not published through Buffer. */
  manual: boolean;
}

export interface MetricSnapshot {
  id: string;
  postId: string;
  day: string;
  impressions: number | null;
  reach: number | null;
  reactions: number | null;
  comments: number | null;
  reposts: number | null;
  networkEngagementRate: number | null;
}

export interface SyncAggregate {
  label: string;
  metrics: { type: string; value: number; unit: string }[];
}

export interface SyncRun {
  id: string;
  startedAt: string;
  finishedAt: string;
  ok: boolean;
  message: string;
  postsUpserted: number;
  ideasUpserted: number;
  aggregates: SyncAggregate[];
}

export interface Settings {
  tagline: string;
  weeklyPostTarget: number;
  ownerName: string;
}

export interface Database {
  version: 1;
  initialized: boolean;
  /** "notion" is Brian's export. "sample" is labeled fake data for layout work. */
  dataset: "notion" | "sample";
  updatedAt: string;
  settings: Settings;
  posts: Post[];
  hooks: Hook[];
  formats: Format[];
  goals: Goal[];
  sourcePieces: SourcePiece[];
  inquiries: Inquiry[];
  channels: ChannelRecord[];
  snapshots: MetricSnapshot[];
  syncRuns: SyncRun[];
}

export function isPillar(value: string | null | undefined): value is Pillar {
  return !!value && (PILLARS as readonly string[]).includes(value);
}

export function isChannel(value: string | null | undefined): value is ChannelKey {
  return !!value && (CHANNELS as readonly string[]).includes(value);
}

export function isStatus(value: string | null | undefined): value is PostStatus {
  return !!value && (POST_STATUSES as readonly string[]).includes(value);
}
