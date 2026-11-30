import assert from "node:assert/strict";
import test from "node:test";
import { applyGenericRows, genericRowsFromRecords, parseCsv } from "../src/lib/generic-import";
import { engagementRate, goalProgress, ideaScore, isStuckDrafting, linkedInProgress, median, selectPlanningWeek } from "../src/lib/metrics";
import { notionBundleToDb } from "../src/lib/notion";
import { buildSampleDb } from "../src/lib/sample";
import { buildNotionDb } from "../src/lib/seed-data";
import { syncFromBuffer } from "../src/lib/sync";
import { etLocalToIso, formatTimeEt, isoToKey, weekStartKey, zonedKey } from "../src/lib/time";
import type { BufferClient } from "../src/lib/buffer/client";
import type { Database, Post } from "../src/lib/types";

const now = new Date("2026-11-29T18:00:00Z");

test("America/New_York conversion matches the command center dates", () => {
  assert.equal(zonedKey(new Date("2026-11-29T18:00:00Z")), "2026-11-29");
  assert.equal(weekStartKey(now), "2026-11-23");
  assert.equal(isoToKey("2026-12-01T14:00:00Z"), "2026-12-01");
  assert.equal(formatTimeEt("2026-12-01T14:00:00Z"), "9:00 AM ET");
  assert.equal(etLocalToIso("2026-12-01", "09:00"), "2026-12-01T14:00:00.000Z");
});

test("the Notion export is the real dataset and formulas are computed", () => {
  const db = buildNotionDb();
  assert.equal(db.dataset, "notion");
  assert.equal(db.posts.length, 164);
  assert.equal(db.posts.filter((post) => post.status === "Posted").length, 123);
  assert.equal(db.posts.filter((post) => post.status === "Idea").length, 41);
  assert.equal(db.hooks.length, 120);
  assert.equal(db.formats.length, 10);
  assert.equal(db.goals.length, 3);
  assert.equal(db.sourcePieces.length, 36);
  assert.equal(db.posts.some((post) => post.sample), false);
  assert.equal(db.inquiries.length, 0);

  const lesson = db.formats.find((format) => format.name === "Moment to lesson");
  assert.ok(lesson);
  assert.deepEqual(lesson?.bestFor, ["Body", "Business", "Room", "Personal"]);
  const parent = db.posts.find((post) => post.title.startsWith("I turned 47"));
  assert.equal(parent?.formatId, lesson?.id);
  assert.equal(parent?.impressions, null);
  assert.equal(parent?.reactions, 9);
  assert.equal(parent?.reposts, null);

  const withBoth = db.posts.find((post) => post.impressions === 194 && post.reach === 123);
  assert.ok(withBoth);
  assert.equal(engagementRate(withBoth!).value, (1 / 194) * 100);
  assert.equal(engagementRate({ impressions: null, reactions: 2, comments: 0, reposts: null, networkEngagementRate: 3.5 }).source, "buffer");

  const rates = db.posts.map((post) => engagementRate(post).value).filter((value): value is number => value != null);
  assert.ok(rates.length >= 100);
  assert.ok((median(rates) ?? 0) > 0);

  const week = selectPlanningWeek(now, db.posts, 2);
  assert.equal(week.label, "Next week");
  assert.equal(week.start, "2026-11-30");
  assert.equal(week.end, "2026-12-06");
  assert.equal(week.planned, 2);
  assert.equal(week.shipped, 0);

  const linkedIn = db.goals.find((goal) => goal.kind === "linkedin_posts");
  assert.ok(linkedIn);
  assert.deepEqual(linkedInProgress(db.posts, linkedIn!, now), {
    total: 0,
    target: 9,
    byPillar: [
      { pillar: "Body", count: 0, target: 3 },
      { pillar: "Business", count: 0, target: 3 },
      { pillar: "Room", count: 0, target: 3 },
    ],
  });
  const issues = db.goals.find((goal) => goal.kind === "substack_issues");
  assert.equal(goalProgress(db, issues!, now).current, 0);
});

test("sample data stays labeled and separate", () => {
  const sample = buildSampleDb();
  assert.equal(sample.dataset, "sample");
  assert.ok(sample.posts.every((post) => post.sample && post.title.startsWith("[Sample]")));
  assert.ok(sample.posts.some((post) => post.channels.includes("LinkedIn") && post.status === "Posted"));
  assert.ok(sample.posts.some((post) => post.channels.includes("X") && post.status === "Posted"));
  assert.ok(sample.posts.some((post) => post.channels.includes("Threads")));
  assert.ok(sample.posts.some((post) => post.status === "Drafting"));
  assert.ok(sample.posts.some((post) => post.status === "Scheduled"));
  assert.ok(sample.settings.tagline.startsWith("[Sample]"));
  const real = buildNotionDb();
  assert.equal(real.posts.some((post) => post.title.includes("[Sample]")), false);
});

test("generic CSV uses the documented schema and updates a matching post", () => {
  const csv = `title,date,channel,pillar,format,hook,status,reach/impressions,reach,reactions,comments,reposts,url
Saturday afternoon at the park.,2026-01-24T21:40:00Z,LinkedIn,Body,Image,Saturday,Posted,200,150,3,1,0,https://example.com/park`;
  const records = parseCsv(csv);
  const { rows, errors } = genericRowsFromRecords(records);
  assert.equal(errors.length, 0);
  assert.equal(rows[0].impressions, 200);
  assert.equal(rows[0].reach, 150);
  assert.equal(rows[0].channels[0], "LinkedIn");
  const db = notionBundleToDb({
    posts: [
      {
        title: "Saturday afternoon at the park.",
        date: "2026-01-24T21:40:00Z",
        channel: ["LinkedIn"],
        pillar: "Body",
        format: "Image",
        status: "Posted",
        reach_impressions: 194,
        reach: 123,
        reactions: 1,
        comments: 0,
        notion_id: "post_park",
      },
    ],
    hooks: [],
    formats: [],
    goals: [],
    pillarPieces: [],
  });
  const result = applyGenericRows(db, rows);
  assert.equal(result.updated, 1);
  assert.equal(result.created, 0);
  assert.equal(db.posts[0].impressions, 200);
  assert.equal(db.posts[0].reach, 150);
  assert.equal(db.posts[0].reposts, 0);
  assert.equal(db.posts[0].url, "https://example.com/park");
});

test("stuck drafting is a Drafting row untouched for 7 days, not an idea", () => {
  const post = basePost({ status: "Drafting", updatedAt: "2026-11-01T00:00:00Z" });
  assert.equal(isStuckDrafting(post, now), true);
  assert.equal(isStuckDrafting(basePost({ status: "Idea", updatedAt: "2026-11-01T00:00:00Z" }), now), false);
  assert.equal(ideaScore(basePost({ impact: 4, ease: 5 })), 20);
});

test("sync matches Buffer posts by id and does not publish", async () => {
  const db = buildNotionDb();
  const before = db.posts.length;
  const target = db.posts.find((post) => post.bufferPostId === "695d324e1a89782758e659e2");
  assert.ok(target);
  const client = {
    async listChannels() {
      return [
        {
          id: "68125eab3dcfffe9e720a162",
          name: "brianhain",
          displayName: "Brian Hain",
          service: "linkedin",
          avatar: "https://example.com/avatar.png",
          timezone: "America/New_York",
          isDisconnected: false,
        },
      ];
    },
    async listPosts() {
      return [
        {
          id: "695d324e1a89782758e659e2",
          text: "Imported text",
          status: "sent",
          dueAt: null,
          sentAt: "2026-01-05T14:25:00Z",
          createdAt: "2026-01-05T14:00:00Z",
          channelId: "68125eab3dcfffe9e720a162",
          channelService: "linkedin",
          externalLink: "https://www.linkedin.com/feed/update/example",
          metrics: [
            { type: "impressions", value: 222, unit: "count" },
            { type: "reactions", value: 5, unit: "count" },
            { type: "comments", value: 1, unit: "count" },
            { type: "engagementRate", value: 2.7, unit: "percentage" },
          ],
          metricsUpdatedAt: "2026-11-29T00:00:00Z",
        },
        {
          id: "brand_new_buffer_post",
          text: "A draft that only exists in Buffer",
          status: "draft",
          dueAt: null,
          sentAt: null,
          createdAt: "2026-11-28T12:00:00Z",
          channelId: "68125eab3dcfffe9e720a162",
          channelService: "linkedin",
          externalLink: null,
          metrics: null,
          metricsUpdatedAt: null,
        },
      ];
    },
    async listIdeas() {
      return [{ id: "idea_buffer_1", title: "From Buffer", text: "Not scheduled", createdAt: "2026-11-20T00:00:00Z" }];
    },
    async aggregatedMetrics() {
      return { metrics: [{ type: "postCount", value: 2, unit: "count" }], metricsUpdatedAt: null };
    },
    async createDraftPost() {
      throw new Error("sync must not create posts");
    },
    async createIdea() {
      throw new Error("sync must not create ideas");
    },
  } as unknown as BufferClient;
  const summary = await syncFromBuffer(db, client, now);
  assert.equal(summary.ok, true);
  assert.equal(target?.impressions, 222);
  assert.equal(target?.reactions, 5);
  assert.equal(target?.networkEngagementRate, 2.7);
  assert.equal(target?.url, "https://www.linkedin.com/feed/update/example");
  assert.equal(target?.title.startsWith("In a world"), true);
  assert.ok(db.posts.some((post) => post.bufferPostId === "brand_new_buffer_post" && post.status === "Drafting"));
  assert.ok(db.posts.some((post) => post.bufferIdeaId === "idea_buffer_1" && post.status === "Idea"));
  assert.ok(db.posts.length > before);
  assert.equal(db.channels.find((channel) => channel.key === "LinkedIn")?.avatarUrl, "https://example.com/avatar.png");
  assert.equal(db.syncRuns[0].aggregates[0].metrics[0].value, 2);
});

function basePost(partial: Partial<Post>): Post {
  return {
    id: "p",
    notionId: null,
    title: "T",
    body: "",
    date: null,
    channels: ["LinkedIn"],
    pillar: "Body",
    mediaFormat: "Text",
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
    source: null,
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
    ...partial,
  };
}

void (null as Database | null);
