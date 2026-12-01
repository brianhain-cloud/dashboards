import { randomUUID } from "crypto";
import type { Database, Post, PostStatus } from "./types";
import { normalizeChannel, statusOf } from "./notion";
import { isoToKey } from "./time";
import { isPillar } from "./types";

export interface ImportResult {
  created: number;
  updated: number;
  errors: string[];
}

export interface GenericRow {
  title: string;
  date: string | null;
  channels: Post["channels"];
  pillar: Post["pillar"];
  mediaFormat: string | null;
  hook: string | null;
  status: PostStatus;
  impressions: number | null;
  reach: number | null;
  reactions: number | null;
  comments: number | null;
  reposts: number | null;
  url: string | null;
  body: string | null;
  notes: string | null;
  impact: number | null;
  ease: number | null;
}

const HEADER_ALIASES: Record<string, keyof GenericRow | "impressions"> = {
  title: "title",
  date: "date",
  channel: "channels",
  channels: "channels",
  pillar: "pillar",
  format: "mediaFormat",
  media_format: "mediaFormat",
  hook: "hook",
  status: "status",
  impressions: "impressions",
  reach_impressions: "impressions",
  "reach/impressions": "impressions",
  reach: "reach",
  reactions: "reactions",
  comments: "comments",
  reposts: "reposts",
  shares: "reposts",
  url: "url",
  link: "url",
  body: "body",
  draft_text: "body",
  text: "body",
  notes: "notes",
  impact: "impact",
  ease: "ease",
};

export function parseCsv(text: string): Record<string, string>[] {
  const rows = splitCsvRecords(text).filter((row) => row.some((cell) => cell.trim() !== ""));
  if (!rows.length) return [];
  const headers = rows[0].map((header) => normalizeHeader(header));
  return rows.slice(1).map((cells) => {
    const record: Record<string, string> = {};
    headers.forEach((header, index) => {
      if (!header) return;
      record[header] = cells[index] ?? "";
    });
    return record;
  });
}

export function genericRowsFromRecords(records: Record<string, unknown>[]): { rows: GenericRow[]; errors: string[] } {
  const rows: GenericRow[] = [];
  const errors: string[] = [];
  records.forEach((record, index) => {
    const normalized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(record)) normalized[normalizeHeader(key)] = value;
    if (!normalized.title || String(normalized.title).trim() === "") {
      errors.push(`Row ${index + 1} is missing a title.`);
      return;
    }
    const channels = channelList(normalized.channel ?? normalized.channels);
    const pillarText = typeof normalized.pillar === "string" ? normalized.pillar.trim() : "";
    rows.push({
      title: String(normalized.title).trim(),
      date: stringish(normalized.date),
      channels,
      pillar: isPillar(pillarText) ? pillarText : null,
      mediaFormat: stringish(normalized.format ?? normalized.media_format),
      hook: stringish(normalized.hook),
      status: normalized.status ? statusOf(normalized.status) : "Posted",
      impressions: numberish(normalized.impressions ?? normalized.reach_impressions ?? normalized["reach/impressions"]),
      reach: numberish(normalized.reach),
      reactions: numberish(normalized.reactions),
      comments: numberish(normalized.comments),
      reposts: numberish(normalized.reposts ?? normalized.shares),
      url: stringish(normalized.url ?? normalized.link),
      body: stringish(normalized.body ?? normalized.draft_text ?? normalized.text),
      notes: stringish(normalized.notes),
      impact: clampScore(numberish(normalized.impact)),
      ease: clampScore(numberish(normalized.ease)),
    });
  });
  return { rows, errors };
}

export function applyGenericRows(db: Database, rows: GenericRow[], now = new Date()): ImportResult {
  let created = 0;
  let updated = 0;
  for (const row of rows) {
    const existing = findMatch(db, row);
    if (!existing) {
      db.posts.push(rowToPost(row, now));
      created += 1;
      continue;
    }
    if (row.date) existing.date = row.date;
    if (row.channels.length) existing.channels = row.channels;
    if (row.pillar) existing.pillar = row.pillar;
    if (row.mediaFormat) existing.mediaFormat = row.mediaFormat;
    if (row.hook) existing.hook = row.hook;
    if (row.status) existing.status = row.status;
    if (row.impressions != null) existing.impressions = row.impressions;
    if (row.reach != null) existing.reach = row.reach;
    if (row.reactions != null) existing.reactions = row.reactions;
    if (row.comments != null) existing.comments = row.comments;
    if (row.reposts != null) existing.reposts = row.reposts;
    if (row.url) existing.url = row.url;
    if (row.body) existing.body = row.body;
    if (row.notes) existing.notes = row.notes;
    if (row.impact != null) existing.impact = row.impact;
    if (row.ease != null) existing.ease = row.ease;
    existing.updatedAt = now.toISOString();
    updated += 1;
  }
  db.updatedAt = now.toISOString();
  return { created, updated, errors: [] };
}

function findMatch(db: Database, row: GenericRow): Post | undefined {
  if (row.url) {
    const byUrl = db.posts.find((post) => post.url && post.url === row.url);
    if (byUrl) return byUrl;
  }
  return db.posts.find((post) => {
    if (post.title.trim().toLowerCase() !== row.title.trim().toLowerCase()) return false;
    const sameDate = !row.date || isoToKey(post.date) === isoToKey(row.date);
    const sameChannel = !row.channels.length || row.channels.some((channel) => post.channels.includes(channel));
    return sameDate && sameChannel;
  });
}

function rowToPost(row: GenericRow, now: Date): Post {
  return {
    id: randomUUID(),
    notionId: null,
    title: row.title,
    body: row.body ?? "",
    date: row.date,
    channels: row.channels,
    pillar: row.pillar,
    mediaFormat: row.mediaFormat,
    formatId: null,
    hookId: null,
    hook: row.hook,
    status: row.status,
    impressions: row.impressions,
    reach: row.reach,
    reactions: row.reactions,
    comments: row.comments,
    reposts: row.reposts,
    networkEngagementRate: null,
    url: row.url,
    impact: row.impact,
    ease: row.ease,
    notes: row.notes,
    firstComment: null,
    funnelCta: null,
    source: "CSV import",
    repurposed: false,
    followUpDate: null,
    bufferPostId: null,
    bufferIdeaId: null,
    notionUrl: null,
    sourcePieceIds: [],
    composeGroupId: null,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    sample: false,
  };
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, "_");
}

function channelList(value: unknown): Post["channels"] {
  const parts = Array.isArray(value) ? value.map(String) : typeof value === "string" ? value.split(/[;,|]/) : [];
  return [...new Set(parts.map((part) => normalizeChannel(part)).filter((part): part is Post["channels"][number] => !!part))];
}

function stringish(value: unknown): string | null {
  if (typeof value !== "string") return value == null ? null : String(value);
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function numberish(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = Number(value.replace(/[$,]/g, "").trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function clampScore(value: number | null): number | null {
  if (value == null) return null;
  const rounded = Math.round(value);
  if (rounded < 1 || rounded > 5) return null;
  return rounded;
}

function splitCsvRecords(text: string): string[][] {
  const records: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (inQuotes) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === ",") {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      row.push(cell);
      records.push(row);
      row = [];
      cell = "";
      continue;
    }
    cell += char;
  }
  if (cell.length || row.length) {
    row.push(cell);
    records.push(row);
  }
  return records;
}

void HEADER_ALIASES;
