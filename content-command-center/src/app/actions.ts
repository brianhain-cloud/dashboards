"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAuthed } from "@/lib/auth";
import { bufferChannelId } from "@/lib/config";
import { createBufferClient } from "@/lib/buffer/client";
import { DraftOnlyError } from "@/lib/buffer/guard";
import { importFiles } from "@/lib/importers";
import { forceWrite, loadDb, updateDb } from "@/lib/store";
import { syncFromBuffer } from "@/lib/sync";
import { etLocalToIso } from "@/lib/time";
import { BUFFER_CHANNELS, isChannel, isPillar, isStatus, type ChannelKey, type InquiryKind, type InquiryStatus, type Pillar, type Post } from "@/lib/types";

export interface ActionResult {
  ok: boolean;
  message: string;
}

async function requireUser() {
  if (!(await isAuthed())) throw new Error("Sign in required.");
}

function blankPost(partial: Partial<Post> & Pick<Post, "title" | "status">): Post {
  const now = new Date().toISOString();
  return {
    id: randomUUID(),
    notionId: null,
    body: "",
    date: null,
    channels: [],
    pillar: null,
    mediaFormat: null,
    formatId: null,
    hookId: null,
    hook: null,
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
    source: "Command center",
    repurposed: false,
    followUpDate: null,
    bufferPostId: null,
    bufferIdeaId: null,
    notionUrl: null,
    sourcePieceIds: [],
    composeGroupId: null,
    boardColumn: null,
    createdAt: now,
    updatedAt: now,
    sample: false,
    ...partial,
  };
}

export async function createIdea(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (!title && !body) return { ok: false, message: "Add a title or a note." };
  const pillar = pillarValue(formData.get("pillar"));
  const channels = channelValues(formData.getAll("channels"));
  const impact = scoreValue(formData.get("impact"));
  const ease = scoreValue(formData.get("ease"));
  const hook = textOrNull(formData.get("hook"));
  const mediaFormat = textOrNull(formData.get("mediaFormat"));
  const formatId = textOrNull(formData.get("formatId"));
  const date = dateValue(formData.get("date"), formData.get("time"));
  const alsoBuffer = formData.get("bufferIdea") === "on";
  let bufferIdeaId: string | null = null;
  let bufferMessage = "";
  if (alsoBuffer) {
    if (!process.env.BUFFER_API_KEY) {
      bufferMessage = " Saved here. BUFFER_API_KEY is not set, so Buffer was not called.";
    } else {
      try {
        const client = createBufferClient({ apiKey: process.env.BUFFER_API_KEY });
        const created = await client.createIdea({ title, text: body || title });
        bufferIdeaId = created.id;
        bufferMessage = " Also saved as a Buffer idea. Nothing was scheduled.";
      } catch (error) {
        bufferMessage = ` Saved here. Buffer was not updated: ${errorMessage(error)}`;
      }
    }
  }
  await updateDb((db) => {
    db.posts.push(
      blankPost({
        title: title || body.slice(0, 140),
        body,
        status: "Idea",
        pillar,
        channels,
        impact,
        ease,
        hook,
        mediaFormat,
        formatId,
        date,
        bufferIdeaId,
        boardColumn: "unassigned",
        source: bufferIdeaId ? "Buffer idea" : "Command center",
      }),
    );
  });
  revalidatePath("/");
  revalidatePath("/ideas");
  return { ok: true, message: `Idea saved.${bufferMessage}` };
}

export async function saveDraft(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const text = String(formData.get("text") ?? "").trim();
  if (!text) return { ok: false, message: "Write the post first." };
  const channels = channelValues(formData.getAll("channels"));
  if (!channels.length) return { ok: false, message: "Pick at least one channel." };
  const title = textOrNull(formData.get("title")) ?? text.split("\n").find((line) => line.trim())?.slice(0, 140) ?? "Untitled";
  const pillar = pillarValue(formData.get("pillar"));
  const mediaFormat = textOrNull(formData.get("mediaFormat"));
  const formatId = textOrNull(formData.get("formatId"));
  const hook = textOrNull(formData.get("hook"));
  const groupId = randomUUID();
  const bufferIds = new Map<ChannelKey, string>();
  const notes: string[] = [];

  const bufferChannels = channels.filter((channel) => BUFFER_CHANNELS.includes(channel));
  const manualChannels = channels.filter((channel) => !BUFFER_CHANNELS.includes(channel));

  if (bufferChannels.length && !process.env.BUFFER_API_KEY) {
    notes.push("BUFFER_API_KEY is not set, so nothing was sent to Buffer. The draft is saved here only.");
  } else if (bufferChannels.length) {
    const client = createBufferClient({ apiKey: process.env.BUFFER_API_KEY as string });
    const db = await (await import("@/lib/store")).loadDb();
    for (const channel of bufferChannels) {
      const channelId = bufferChannelId(channel, db.channels);
      if (!channelId) {
        notes.push(`${channel} has no Buffer channel id.`);
        continue;
      }
      try {
        const created = await client.createDraftPost({ channelId, text });
        bufferIds.set(channel, created.id);
      } catch (error) {
        notes.push(`${channel}: ${errorMessage(error)}`);
      }
    }
  }
  if (manualChannels.length) {
    notes.push(`${manualChannels.join(" and ")} ${manualChannels.length === 1 ? "is" : "are"} not in Buffer. Saved here only.`);
  }

  await updateDb((db) => {
    for (const channel of channels) {
      const bufferPostId = bufferIds.get(channel) ?? null;
      db.posts.push(
        blankPost({
          title,
          body: text,
          status: "Drafting",
          channels: [channel],
          pillar,
          mediaFormat,
          formatId,
          hook,
          composeGroupId: groupId,
          bufferPostId,
          source: bufferPostId ? "Buffer draft" : "Local draft",
        }),
      );
    }
  });
  revalidatePath("/");
  revalidatePath("/queue");
  revalidatePath("/publish");
  const drafted = bufferIds.size;
  const lead = drafted
    ? `Saved ${drafted} Buffer draft${drafted === 1 ? "" : "s"}. Nothing was queued or published.`
    : "Saved a local draft. Nothing was sent to Buffer.";
  return { ok: true, message: [lead, ...notes].join(" ") };
}

export async function logMetrics(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const postId = textOrNull(formData.get("postId"));
  const impressions = numberOrNull(formData.get("impressions"));
  const reach = numberOrNull(formData.get("reach"));
  const reactions = numberOrNull(formData.get("reactions"));
  const comments = numberOrNull(formData.get("comments"));
  const reposts = numberOrNull(formData.get("reposts"));
  const url = textOrNull(formData.get("url"));
  if (!postId) {
    const title = String(formData.get("title") ?? "").trim();
    const channels = channelValues(formData.getAll("channels"));
    if (!title) return { ok: false, message: "Name the post." };
    if (!channels.length) return { ok: false, message: "Pick a channel." };
    await updateDb((db) => {
      db.posts.push(
        blankPost({
          title,
          status: "Posted",
          channels,
          pillar: pillarValue(formData.get("pillar")),
          date: dateValue(formData.get("date"), formData.get("time")),
          impressions,
          reach,
          reactions,
          comments,
          reposts,
          url,
          source: "Manual metrics",
          mediaFormat: textOrNull(formData.get("mediaFormat")),
          hook: textOrNull(formData.get("hook")),
        }),
      );
    });
  } else {
    let found = false;
    await updateDb((db) => {
      const post = db.posts.find((item) => item.id === postId);
      if (!post) return;
      found = true;
      post.impressions = impressions;
      post.reach = reach;
      post.reactions = reactions;
      post.comments = comments;
      post.reposts = reposts;
      if (url) post.url = url;
      post.updatedAt = new Date().toISOString();
    });
    if (!found) return { ok: false, message: "That post is no longer here." };
  }
  revalidatePath("/");
  revalidatePath("/analytics");
  return { ok: true, message: "Metrics saved." };
}

export async function updatePost(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const id = String(formData.get("id") ?? "");
  let found = false;
  await updateDb((db) => {
    const post = db.posts.find((item) => item.id === id);
    if (!post) return;
    found = true;
    post.title = String(formData.get("title") ?? post.title).trim() || post.title;
    post.body = String(formData.get("body") ?? post.body);
    const status = String(formData.get("status") ?? "");
    if (isStatus(status)) post.status = status;
    post.pillar = pillarValue(formData.get("pillar"));
    post.channels = channelValues(formData.getAll("channels"));
    post.mediaFormat = textOrNull(formData.get("mediaFormat"));
    post.formatId = textOrNull(formData.get("formatId"));
    post.hook = textOrNull(formData.get("hook"));
    post.impact = scoreValue(formData.get("impact"));
    post.ease = scoreValue(formData.get("ease"));
    post.notes = textOrNull(formData.get("notes"));
    post.repurposed = formData.get("repurposed") === "on";
    const date = dateValue(formData.get("date"), formData.get("time"));
    post.date = formData.get("clearDate") === "on" ? null : date ?? post.date;
    if (formData.has("impressions")) post.impressions = numberOrNull(formData.get("impressions"));
    if (formData.has("reach")) post.reach = numberOrNull(formData.get("reach"));
    if (formData.has("reactions")) post.reactions = numberOrNull(formData.get("reactions"));
    if (formData.has("comments")) post.comments = numberOrNull(formData.get("comments"));
    if (formData.has("reposts")) post.reposts = numberOrNull(formData.get("reposts"));
    post.url = textOrNull(formData.get("url"));
    post.updatedAt = new Date().toISOString();
  });
  if (!found) return { ok: false, message: "That post is no longer here." };
  revalidatePath("/");
  revalidatePath(`/posts/${id}`);
  revalidatePath("/ideas");
  revalidatePath("/queue");
  revalidatePath("/publish");
  return { ok: true, message: "Saved." };
}

export async function scoreIdea(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const id = String(formData.get("id") ?? "");
  await updateDb((db) => {
    const post = db.posts.find((item) => item.id === id);
    if (!post) return;
    post.impact = scoreValue(formData.get("impact"));
    post.ease = scoreValue(formData.get("ease"));
    const pillar = pillarValue(formData.get("pillar"));
    if (formData.has("pillar")) post.pillar = pillar;
    post.updatedAt = new Date().toISOString();
  });
  revalidatePath("/ideas");
  return { ok: true, message: "Score saved." };
}

export async function duplicatePost(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const id = String(formData.get("id") ?? "");
  let created = false;
  await updateDb((db) => {
    const post = db.posts.find((item) => item.id === id);
    if (!post) return;
    created = true;
    const now = new Date().toISOString();
    db.posts.unshift({
      ...post,
      id: randomUUID(),
      status: "Drafting",
      bufferPostId: null,
      bufferIdeaId: null,
      notionId: null,
      notionUrl: null,
      source: "Duplicate",
      createdAt: now,
      updatedAt: now,
    });
  });
  revalidatePath("/");
  revalidatePath("/queue");
  revalidatePath("/publish");
  revalidatePath("/ideas");
  return created ? { ok: true, message: "Duplicated as a draft." } : { ok: false, message: "That post is gone." };
}

export async function moveIdea(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const id = String(formData.get("id") ?? "");
  const column = String(formData.get("column") ?? "");
  if (column !== "unassigned" && column !== "todo" && column !== "progress" && column !== "done") {
    return { ok: false, message: "Unknown column." };
  }
  await updateDb((db) => {
    const post = db.posts.find((item) => item.id === id);
    if (!post) return;
    post.boardColumn = column;
    post.updatedAt = new Date().toISOString();
  });
  revalidatePath("/ideas");
  return { ok: true, message: "Moved." };
}

export async function deletePost(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const id = String(formData.get("id") ?? "");
  await updateDb((db) => {
    db.posts = db.posts.filter((post) => post.id !== id);
  });
  revalidatePath("/");
  revalidatePath("/queue");
  revalidatePath("/publish");
  revalidatePath("/ideas");
  redirect("/queue");
}

export async function updateGoal(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const id = String(formData.get("id") ?? "");
  await updateDb((db) => {
    const goal = db.goals.find((item) => item.id === id);
    if (!goal) return;
    const target = numberOrNull(formData.get("target"));
    if (target != null) goal.target = target;
    goal.note = String(formData.get("note") ?? goal.note);
    goal.useManual = formData.get("useManual") === "on";
    goal.manualCount = numberOrNull(formData.get("manualCount"));
    goal.due = textOrNull(formData.get("due"));
  });
  revalidatePath("/");
  revalidatePath("/goals");
  return { ok: true, message: "Goal updated." };
}

export async function saveInquiry(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { ok: false, message: "Name the inquiry." };
  const kind = formData.get("kind") === "advisory" ? "advisory" : "speaking";
  const status = inquiryStatus(formData.get("status"));
  const id = textOrNull(formData.get("id"));
  await updateDb((db) => {
    if (id) {
      const inquiry = db.inquiries.find((item) => item.id === id);
      if (!inquiry) return;
      inquiry.name = name;
      inquiry.kind = kind as InquiryKind;
      inquiry.status = status;
      inquiry.date = textOrNull(formData.get("date")) ?? inquiry.date;
      inquiry.notes = String(formData.get("notes") ?? "");
      return;
    }
    db.inquiries.push({
      id: randomUUID(),
      name,
      kind,
      status,
      date: textOrNull(formData.get("date")) ?? new Date().toISOString().slice(0, 10),
      notes: String(formData.get("notes") ?? ""),
      sample: false,
    });
  });
  revalidatePath("/goals");
  revalidatePath("/");
  return { ok: true, message: "Inquiry saved." };
}

export async function deleteInquiry(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const id = String(formData.get("id") ?? "");
  await updateDb((db) => {
    db.inquiries = db.inquiries.filter((inquiry) => inquiry.id !== id);
  });
  revalidatePath("/goals");
  return { ok: true, message: "Inquiry removed." };
}

export async function saveSource(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { ok: false, message: "Name the source." };
  const id = textOrNull(formData.get("id"));
  await updateDb((db) => {
    const existing = id ? db.sourcePieces.find((piece) => piece.id === id) : undefined;
    const next = {
      title,
      author: textOrNull(formData.get("author")),
      type: textOrNull(formData.get("type")),
      pillar: pillarValue(formData.get("pillar")),
      published: textOrNull(formData.get("published")),
      url: textOrNull(formData.get("url")),
      targetPosts: numberOrNull(formData.get("targetPosts")),
      notes: textOrNull(formData.get("notes")),
    };
    if (existing) Object.assign(existing, next);
    else {
      db.sourcePieces.push({
        id: randomUUID(),
        notionId: null,
        notionUrl: null,
        sample: false,
        ...next,
      });
    }
  });
  revalidatePath("/sources");
  return { ok: true, message: "Source saved." };
}

export async function saveHook(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const text = String(formData.get("text") ?? "").trim();
  if (!text) return { ok: false, message: "Write the hook." };
  await updateDb((db) => {
    db.hooks.push({
      id: randomUUID(),
      notionId: null,
      text,
      hookType: textOrNull(formData.get("hookType")),
      pattern: textOrNull(formData.get("pattern")),
      notes: textOrNull(formData.get("notes")),
      notionUrl: null,
      sample: false,
    });
  });
  revalidatePath("/hooks");
  return { ok: true, message: "Hook added." };
}

export async function saveFormat(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { ok: false, message: "Name the format." };
  const bestFor = (formData.getAll("bestFor").map(String).filter(isPillar)) as Pillar[];
  await updateDb((db) => {
    db.formats.push({
      id: randomUUID(),
      notionId: null,
      name,
      description: String(formData.get("description") ?? ""),
      bestFor,
      notionUrl: null,
      sample: false,
    });
  });
  revalidatePath("/hooks");
  return { ok: true, message: "Format added." };
}

export async function updateSettings(formData: FormData): Promise<ActionResult> {
  await requireUser();
  await updateDb((db) => {
    const tagline = String(formData.get("tagline") ?? "").trim();
    if (tagline) db.settings.tagline = tagline;
    const weekly = numberOrNull(formData.get("weeklyPostTarget"));
    if (weekly != null && weekly > 0) db.settings.weeklyPostTarget = weekly;
  });
  revalidatePath("/");
  revalidatePath("/setup");
  return { ok: true, message: "Settings saved." };
}

export async function importUpload(formData: FormData): Promise<ActionResult> {
  await requireUser();
  const files = formData.getAll("files").filter((item): item is File => item instanceof File && item.size > 0);
  if (!files.length) return { ok: false, message: "Choose at least one file." };
  const parsed: { name: string; text: string }[] = [];
  for (const file of files) {
    parsed.push({ name: file.name, text: await file.text() });
  }
  let message = "";
  let ok = false;
  await updateDb((db) => {
    const result = importFiles(db, parsed);
    ok = result.ok;
    message = result.message;
  });
  revalidatePath("/");
  revalidatePath("/analytics");
  revalidatePath("/ideas");
  return { ok, message };
}

export async function syncBuffer(): Promise<ActionResult> {
  await requireUser();
  if (!process.env.BUFFER_API_KEY) {
    return { ok: false, message: "BUFFER_API_KEY is not set. Local data is unchanged." };
  }
  try {
    const client = createBufferClient({ apiKey: process.env.BUFFER_API_KEY });
    const db = await loadDb();
    const summary = await syncFromBuffer(db, client);
    await forceWrite(db);
    revalidatePath("/");
    revalidatePath("/analytics");
    revalidatePath("/queue");
    revalidatePath("/publish");
    revalidatePath("/ideas");
    return { ok: summary.ok, message: summary.message };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof DraftOnlyError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}

function textOrNull(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function numberOrNull(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = Number(value.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

function scoreValue(value: FormDataEntryValue | null): number | null {
  const parsed = numberOrNull(value);
  if (parsed == null) return null;
  const rounded = Math.round(parsed);
  return rounded >= 1 && rounded <= 5 ? rounded : null;
}

function pillarValue(value: FormDataEntryValue | null): Pillar | null {
  return typeof value === "string" && isPillar(value) ? value : null;
}

function channelValues(values: FormDataEntryValue[]): ChannelKey[] {
  return [...new Set(values.map(String).filter(isChannel))];
}

function dateValue(date: FormDataEntryValue | null, time: FormDataEntryValue | null): string | null {
  if (typeof date !== "string" || !date) return null;
  const clock = typeof time === "string" && time ? time : "09:00";
  return etLocalToIso(date, clock);
}

function inquiryStatus(value: FormDataEntryValue | null): InquiryStatus {
  const text = String(value ?? "new");
  if (text === "talking" || text === "booked" || text === "passed" || text === "new") return text;
  return "new";
}
