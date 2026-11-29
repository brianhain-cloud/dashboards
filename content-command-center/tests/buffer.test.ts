import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createBufferClient } from "../src/lib/buffer/client";
import { assertDraftOnly, DraftOnlyError } from "../src/lib/buffer/guard";

const draftQuery = `mutation CreateDraft($input: CreatePostInput!) {
  createPost(input: $input) {
    __typename
    ... on PostActionSuccess { post { id text status } }
    ... on MutationError { message }
  }
}`;

test("draft guard accepts the documented draft payload and nothing else", () => {
  assert.doesNotThrow(() =>
    assertDraftOnly(draftQuery, {
      input: { text: "Hello", channelId: "ch", schedulingType: "automatic", mode: "addToQueue", saveToDraft: true, assets: [] },
    }),
  );
  assert.throws(() => assertDraftOnly(draftQuery, { input: { saveToDraft: false, mode: "addToQueue" } }), DraftOnlyError);
  assert.throws(
    () => assertDraftOnly(draftQuery, { input: { saveToDraft: true, mode: "addToQueue", dueAt: "2026-12-01T14:00:00Z" } }),
    DraftOnlyError,
  );
  assert.throws(() => assertDraftOnly(draftQuery, { input: { saveToDraft: true, mode: "shareNow" } }), DraftOnlyError);
  assert.throws(() => assertDraftOnly(draftQuery, { input: { saveToDraft: true, mode: "customScheduled" } }), DraftOnlyError);
  assert.throws(() => assertDraftOnly("mutation Publish { publishPostNow(input: { id: \"x\" }) { id } }"), DraftOnlyError);
  assert.throws(() => assertDraftOnly("mutation Edit { editPost(input: { id: \"x\" }) { id } }"), DraftOnlyError);
});

test("createDraftPost always sends saveToDraft true and never a due date", async () => {
  const calls: { url: string; body: string; auth: string }[] = [];
  const fetchImpl: typeof fetch = async (url, init) => {
    calls.push({
      url: String(url),
      body: String(init?.body),
      auth: (init?.headers as Record<string, string>).Authorization,
    });
    return new Response(
      JSON.stringify({ data: { createPost: { __typename: "PostActionSuccess", post: { id: "draft_1", text: "Hello", status: "draft" } } } }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };
  const client = createBufferClient({ apiKey: "test-key", fetch: fetchImpl, organizationId: "org_1" });
  const created = await client.createDraftPost({ channelId: "channel_1", text: "Hello there" });
  assert.equal(created.id, "draft_1");
  assert.equal(created.status, "draft");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.buffer.com");
  assert.equal(calls[0].auth, "Bearer test-key");
  const payload = JSON.parse(calls[0].body) as { query: string; variables: { input: Record<string, unknown> } };
  assert.equal(payload.variables.input.saveToDraft, true);
  assert.equal(payload.variables.input.mode, "addToQueue");
  assert.equal(payload.variables.input.schedulingType, "automatic");
  assert.deepEqual(payload.variables.input.assets, []);
  assert.equal(payload.variables.input.dueAt, undefined);
  assert.equal(payload.query.includes("publishPostNow"), false);
  assert.equal(payload.query.includes("shareNow"), false);
});

test("createDraftPost surfaces a Buffer mutation error and does not invent a post", async () => {
  const fetchImpl: typeof fetch = async () =>
    new Response(JSON.stringify({ data: { createPost: { __typename: "MutationError", message: "Channel not found" } } }), { status: 200 });
  const client = createBufferClient({ apiKey: "test-key", fetch: fetchImpl });
  await assert.rejects(() => client.createDraftPost({ channelId: "missing", text: "Hello" }), /Channel not found/);
});

test("listPosts follows the cursor and aggregated metrics keep their types", async () => {
  let postsCalls = 0;
  const fetchImpl: typeof fetch = async (_url, init) => {
    const body = JSON.parse(String(init?.body)) as { query: string; variables: { after?: string } };
    if (body.query.includes("aggregatedPostMetrics")) {
      return json({
        data: {
          aggregatedPostMetrics: {
            metrics: [
              { type: "postCount", value: 2, unit: "count" },
              { type: "reactions", value: 9, unit: "count" },
            ],
            metricsUpdatedAt: "2026-11-29T00:00:00Z",
          },
        },
      });
    }
    postsCalls += 1;
    if (!body.variables.after) {
      return json({
        data: {
          posts: {
            edges: [{ node: { id: "p1", text: "One", status: "sent", channelId: "c1", metrics: [{ type: "impressions", value: 10, unit: "count" }] } }],
            pageInfo: { hasNextPage: true, endCursor: "cursor_1" },
          },
        },
      });
    }
    return json({
      data: {
        posts: {
          edges: [{ node: { id: "p2", text: "Two", status: "draft", channelId: "c1", metrics: null } }],
          pageInfo: { hasNextPage: false, endCursor: null },
        },
      },
    });
  };
  const client = createBufferClient({ apiKey: "test-key", fetch: fetchImpl, organizationId: "org" });
  const posts = await client.listPosts();
  assert.equal(postsCalls, 2);
  assert.deepEqual(posts.map((post) => post.id), ["p1", "p2"]);
  const aggregate = await client.aggregatedMetrics("2026-11-01T00:00:00Z", "2026-11-29T00:00:00Z", ["c1"]);
  assert.equal(aggregate.metrics[0].type, "postCount");
  assert.equal(aggregate.metrics[0].value, 2);
});

test("createIdea sends an organization idea and not a post", async () => {
  let payload: { query: string; variables: { input: { organizationId: string; content: { text: string } } } } | undefined;
  const fetchImpl: typeof fetch = async (_url, init) => {
    payload = JSON.parse(String(init?.body));
    return json({ data: { createIdea: { __typename: "Idea", id: "idea_1", content: { title: "Aid station", text: "Notes" } } } });
  };
  const client = createBufferClient({ apiKey: "test-key", fetch: fetchImpl, organizationId: "org_9" });
  const idea = await client.createIdea({ title: "Aid station", text: "Notes" });
  assert.equal(idea.id, "idea_1");
  assert.equal(payload?.variables.input.organizationId, "org_9");
  assert.match(payload?.query ?? "", /createIdea/);
  assert.equal((payload?.query ?? "").includes("createPost"), false);
});

test("the client source has no publish, share-now, or schedule mutation", () => {
  const source = readFileSync(new URL("../src/lib/buffer/client.ts", import.meta.url), "utf8");
  for (const forbidden of ["publishPostNow", "shareNow", "shareNext", "customScheduled", "editPost", "movePostInQueue"]) {
    assert.equal(source.includes(forbidden), false, forbidden);
  }
  assert.match(source, /saveToDraft: true/);
});

function json(body: unknown) {
  return new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
}
