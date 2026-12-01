import type { Database, Goal, Pillar, Post, PostStatus } from "./types";
import {
  calendarDaysBetween,
  formatKey,
  isoToKey,
  monthKeyFromDate,
  weekdayLabelFromIndex,
  weekdayOfKey,
  zonedKey,
  zonedParts,
} from "./time";

export interface Rate {
  value: number | null;
  source: "computed" | "buffer" | null;
}

/** (reactions + comments + reposts) / impressions, as a percent. Null reposts count as 0. */
export function engagementRate(post: Pick<Post, "impressions" | "reactions" | "comments" | "reposts" | "networkEngagementRate">): Rate {
  if (post.impressions != null && post.impressions > 0) {
    const interactions = (post.reactions ?? 0) + (post.comments ?? 0) + (post.reposts ?? 0);
    return { value: (interactions / post.impressions) * 100, source: "computed" };
  }
  if (post.networkEngagementRate != null) {
    return { value: post.networkEngagementRate, source: "buffer" };
  }
  return { value: null, source: null };
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function ideaScore(post: Pick<Post, "impact" | "ease">): number | null {
  if (post.impact == null || post.ease == null) return null;
  return post.impact * post.ease;
}

export function scoreLabel(score: number | null): string | null {
  if (score == null) return null;
  if (score >= 16) return "High";
  if (score >= 8) return "Medium";
  return "Low";
}

export function isShipped(status: PostStatus): boolean {
  return status === "Posted" || status === "Follow-up";
}

export function isStale(post: Post, now: Date): boolean {
  if (isShipped(post.status)) return false;
  return calendarDaysBetween(isoToKey(post.updatedAt) ?? zonedKey(now), zonedKey(now)) >= 14;
}

export function isStuckDrafting(post: Post, now: Date): boolean {
  if (post.status !== "Drafting") return false;
  return calendarDaysBetween(isoToKey(post.updatedAt) ?? zonedKey(now), zonedKey(now)) >= 7;
}

export function isRepurposeReady(post: Post, now: Date): boolean {
  if (post.status !== "Posted" || post.repurposed || !post.date) return false;
  const key = isoToKey(post.date);
  if (!key) return false;
  return calendarDaysBetween(key, zonedKey(now)) >= 30;
}

export interface WeekPlan {
  start: string;
  end: string;
  days: string[];
  /** "This week" when the range contains today, otherwise "Next week". */
  label: "This week" | "Next week";
  planned: number;
  shipped: number;
  weeklyTarget: number;
  byDay: Record<string, Post[]>;
}

export function postsOnDay(posts: Post[], key: string): Post[] {
  return posts.filter((post) => isoToKey(post.date) === key);
}

export function selectPlanningWeek(now: Date, posts: Post[], weeklyTarget: number, pillar?: Pillar | null): WeekPlan {
  const scoped = pillar ? posts.filter((post) => post.pillar === pillar) : posts;
  const thisStart = weekStartFromNow(now);
  const thisEnd = addDays(thisStart, 6);
  const nextStart = addDays(thisStart, 7);
  const nextEnd = addDays(nextStart, 6);
  const inRange = (start: string, end: string) =>
    scoped.filter((post) => {
      const key = isoToKey(post.date);
      return !!key && key >= start && key <= end;
    });
  const thisPosts = inRange(thisStart, thisEnd);
  const useNext = thisPosts.length === 0 && inRange(nextStart, nextEnd).length > 0;
  const start = useNext ? nextStart : thisStart;
  const end = useNext ? nextEnd : thisEnd;
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const inWeek = inRange(start, end);
  const shipped = inWeek.filter((post) => isShipped(post.status));
  const planned = inWeek.filter((post) => !isShipped(post.status));
  const byDay: Record<string, Post[]> = {};
  for (const day of days) byDay[day] = inWeek.filter((post) => isoToKey(post.date) === day);
  return {
    start,
    end,
    days,
    label: useNext ? "Next week" : "This week",
    planned: planned.length,
    shipped: shipped.length,
    weeklyTarget,
    byDay,
  };
}

function weekStartFromNow(now: Date): string {
  const key = zonedKey(now);
  const mondayOffset = (weekdayOfKey(key) + 6) % 7;
  return addDays(key, -mondayOffset);
}

function addDays(key: string, days: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function nextDue(now: Date, posts: Post[], pillar?: Pillar | null): Post | null {
  const nowMs = now.getTime();
  const upcoming = posts
    .filter((post) => !pillar || post.pillar === pillar)
    .filter((post) => post.date && !isShipped(post.status) && new Date(post.date).getTime() >= nowMs)
    .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? ""));
  return upcoming[0] ?? null;
}

export function pipeline(posts: Post[], stage: string, pillar?: Pillar | null): Post[] {
  const scoped = posts.filter((post) => !pillar || post.pillar === pillar);
  if (stage === "ideas") return sortIdeas(scoped.filter((post) => post.status === "Idea"));
  if (stage === "drafting") return scoped.filter((post) => post.status === "Drafting");
  if (stage === "scheduled") return scoped.filter((post) => post.status === "Scheduled").sort(byDate);
  if (stage === "posted") return scoped.filter((post) => post.status === "Posted").sort(byDateDesc);
  const upcoming = scoped.filter((post) => !isShipped(post.status) && post.date).sort(byDate);
  const strategy = scoped.filter((post) => post.status === "Idea" && !post.date && post.source === "Strategy files");
  const recent = scoped.filter((post) => post.status === "Posted").sort(byDateDesc).slice(0, 4);
  const seen = new Set<string>();
  const out: Post[] = [];
  for (const post of [...upcoming, ...strategy, ...recent]) {
    if (seen.has(post.id)) continue;
    seen.add(post.id);
    out.push(post);
  }
  return out.slice(0, 8);
}

function sortIdeas(posts: Post[]): Post[] {
  return [...posts].sort((a, b) => {
    const score = (ideaScore(b) ?? -1) - (ideaScore(a) ?? -1);
    if (score !== 0) return score;
    return (a.date ?? "9999").localeCompare(b.date ?? "9999");
  });
}

function byDate(a: Post, b: Post): number {
  return (a.date ?? "9999").localeCompare(b.date ?? "9999");
}

function byDateDesc(a: Post, b: Post): number {
  return (b.date ?? "").localeCompare(a.date ?? "");
}

export interface LinkedInProgress {
  total: number;
  target: number;
  byPillar: { pillar: Pillar; count: number; target: number }[];
}

export function linkedInProgress(posts: Post[], goal: Goal, now: Date): LinkedInProgress {
  const month = monthKeyFromDate(now);
  const counted = posts.filter((post) => {
    if (!isShipped(post.status)) return false;
    if (!post.channels.includes("LinkedIn")) return false;
    const key = isoToKey(post.date);
    if (!key || !key.startsWith(month)) return false;
    if (goal.pillars.length && (!post.pillar || !goal.pillars.includes(post.pillar))) return false;
    return true;
  });
  const per = goal.pillars.length ? Math.round(goal.target / goal.pillars.length) : goal.target;
  return {
    total: counted.length,
    target: goal.target,
    byPillar: goal.pillars.map((pillar) => ({
      pillar,
      count: counted.filter((post) => post.pillar === pillar).length,
      target: per,
    })),
  };
}

export function inquiryProgress(db: Database, goal: Goal): number {
  if (goal.useManual) return goal.manualCount ?? 0;
  return db.inquiries.filter((inquiry) => inquiry.status !== "passed").length;
}

export function goalProgress(db: Database, goal: Goal, now: Date): { current: number; target: number } {
  if (goal.kind === "linkedin_posts") {
    const progress = linkedInProgress(db.posts, goal, now);
    return { current: progress.total, target: progress.target };
  }
  if (goal.kind === "inquiries") {
    return { current: inquiryProgress(db, goal), target: goal.target };
  }
  return { current: goal.manualCount ?? 0, target: goal.target };
}

export interface BreakdownRow {
  key: string;
  posts: number;
  impressions: number;
  reach: number;
  reactions: number;
  comments: number;
  reposts: number;
  medianRate: number | null;
}

export function breakdown(posts: Post[], keyOf: (post: Post) => string): BreakdownRow[] {
  const groups = new Map<string, Post[]>();
  for (const post of posts) {
    const key = keyOf(post);
    const list = groups.get(key) ?? [];
    list.push(post);
    groups.set(key, list);
  }
  return [...groups.entries()]
    .map(([key, rows]) => summarize(key, rows))
    .sort((a, b) => b.impressions - a.impressions || b.posts - a.posts);
}

function summarize(key: string, rows: Post[]): BreakdownRow {
  const rates = rows.map((post) => engagementRate(post).value).filter((value): value is number => value != null);
  return {
    key,
    posts: rows.length,
    impressions: sum(rows.map((post) => post.impressions)),
    reach: sum(rows.map((post) => post.reach)),
    reactions: sum(rows.map((post) => post.reactions)),
    comments: sum(rows.map((post) => post.comments)),
    reposts: sum(rows.map((post) => post.reposts)),
    medianRate: median(rates),
  };
}

function sum(values: (number | null)[]): number {
  return values.reduce<number>((total, value) => total + (value ?? 0), 0);
}

export interface AnalyticsModel {
  posts: Post[];
  withImpressions: number;
  totals: BreakdownRow;
  medianRate: number | null;
  trends: { label: string; month: string; posts: number; impressions: number; reactions: number; medianRate: number | null }[];
  byPillar: BreakdownRow[];
  byFormat: BreakdownRow[];
  byMedia: BreakdownRow[];
  byWeekday: BreakdownRow[];
  byHour: BreakdownRow[];
  topByImpressions: Post[];
  topByReactions: Post[];
  topByRate: Post[];
  bestWeekday: { label: string; medianRate: number; posts: number } | null;
  bestHour: { label: string; medianRate: number; posts: number } | null;
  channels: { key: string; posts: number; impressions: number; reactions: number; comments: number; medianRate: number | null }[];
}

export function buildAnalytics(posts: Post[], formats: Database["formats"]): AnalyticsModel {
  const shipped = posts.filter((post) => isShipped(post.status));
  const rates = shipped.map((post) => engagementRate(post).value).filter((value): value is number => value != null);
  const formatName = (post: Post) => formats.find((format) => format.id === post.formatId)?.name ?? "Untagged";
  const byMonth = new Map<string, Post[]>();
  for (const post of shipped) {
    const key = isoToKey(post.date);
    if (!key) continue;
    const month = key.slice(0, 7);
    const list = byMonth.get(month) ?? [];
    list.push(post);
    byMonth.set(month, list);
  }
  const trends = [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, rows]) => {
      const row = summarize(month, rows);
      return {
        month,
        label: formatKey(`${month}-01`, { month: "short" }),
        posts: row.posts,
        impressions: row.impressions,
        reactions: row.reactions,
        medianRate: row.medianRate,
      };
    });
  const weekdayOrder = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const byWeekday = weekdayOrder.map((label) => {
    const rows = shipped.filter((post) => {
      const key = isoToKey(post.date);
      return key ? weekdayLabelFromIndex(weekdayOfKey(key)) === label : false;
    });
    return summarize(label, rows);
  });
  const byHour = Array.from({ length: 24 }, (_, hour) => {
    const rows = shipped.filter((post) => {
      if (!post.date || /^\d{4}-\d{2}-\d{2}$/.test(post.date)) return false;
      const date = new Date(post.date);
      if (Number.isNaN(date.getTime())) return false;
      return zonedParts(date).hour === hour;
    });
    return summarize(hourLabel(hour), rows);
  });
  const bestWeekday = bestBucket(byWeekday, 5);
  const bestHour = bestBucket(byHour, 3);
  const channelKeys = ["LinkedIn", "X", "Threads", "Instagram", "Substack"];
  return {
    posts: shipped,
    withImpressions: shipped.filter((post) => post.impressions != null).length,
    totals: summarize("All", shipped),
    medianRate: median(rates),
    trends,
    byPillar: breakdown(shipped, (post) => post.pillar ?? "Untagged"),
    byFormat: breakdown(shipped, formatName),
    byMedia: breakdown(shipped, (post) => post.mediaFormat ?? "Untagged"),
    byWeekday,
    byHour,
    topByImpressions: [...shipped].sort((a, b) => (b.impressions ?? -1) - (a.impressions ?? -1)).slice(0, 8),
    topByReactions: [...shipped].sort((a, b) => (b.reactions ?? -1) - (a.reactions ?? -1)).slice(0, 8),
    topByRate: [...shipped]
      .filter((post) => engagementRate(post).value != null)
      .sort((a, b) => (engagementRate(b).value ?? 0) - (engagementRate(a).value ?? 0))
      .slice(0, 8),
    bestWeekday,
    bestHour,
    channels: channelKeys.map((key) => {
      const rows = shipped.filter((post) => post.channels.includes(key as Post["channels"][number]));
      const row = summarize(key, rows);
      return { key, posts: row.posts, impressions: row.impressions, reactions: row.reactions, comments: row.comments, medianRate: row.medianRate };
    }),
  };
}

function bestBucket(rows: BreakdownRow[], minimumPosts: number): { label: string; medianRate: number; posts: number } | null {
  const eligible = rows.filter((row) => row.posts >= minimumPosts && row.medianRate != null);
  if (!eligible.length) return null;
  eligible.sort((a, b) => (b.medianRate ?? 0) - (a.medianRate ?? 0));
  return { label: eligible[0].key, medianRate: eligible[0].medianRate ?? 0, posts: eligible[0].posts };
}

function hourLabel(hour: number): string {
  const suffix = hour < 12 ? "am" : "pm";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}${suffix}`;
}

export function aboveMedian(post: Post, medianRate: number | null): boolean | null {
  const rate = engagementRate(post).value;
  if (rate == null || medianRate == null) return null;
  return rate > medianRate;
}

export function formatPercent(value: number | null): string {
  if (value == null) return "—";
  return `${value.toFixed(1)}%`;
}

export function formatNumber(value: number | null | undefined): string {
  if (value == null) return "—";
  return value.toLocaleString("en-US");
}
