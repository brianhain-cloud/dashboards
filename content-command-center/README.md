# Content Command Center

Personal content command center for Brian Hain. It replaces the Notion dashboard: a home with the week, goals, and pipeline; a calendar and queue; an ideas bank; a hook and format library; source pieces; analytics; and a composer that can save **Buffer drafts and ideas only**.

Positioning: “I help wellness founders and operators run their bodies and businesses like athletes.”

Dates are stored in UTC and shown in **America/New_York**.

## Drafts only

This app must not queue, schedule, share now, or publish.

Buffer’s GraphQL `createPost` input requires a `mode` even for a draft. Buffer’s own [Create Draft Post](https://developers.buffer.com/examples/create-draft-post.html) example sends `mode: addToQueue` together with `saveToDraft: true`, and documents that the post is stored with status `draft` and is not published. `src/lib/buffer/client.ts` hard-codes that pair, never sends `dueAt`, and exposes no other write. `src/lib/buffer/guard.ts` rejects `publishPostNow`, `editPost`, `shareNow`, `shareNext`, `customScheduled`, a missing `saveToDraft: true`, and any `dueAt` before the request is sent.

`createIdea` is allowed. Ideas are not posts and are not scheduled.

Instagram and Substack are not sent to Buffer. Substack has no API. Their posts and the Athletic & Aware issue count are entered by hand or CSV.

## What the Buffer client does

Verified against the public GraphQL API at `https://api.buffer.com` ([getting started](https://developers.buffer.com/guides/getting-started.html), [posts](https://developers.buffer.com/guides/posts-and-scheduling.html), [ideas](https://developers.buffer.com/guides/ideas.html), [metrics](https://developers.buffer.com/guides/post-metrics.html)). Authentication is a personal API key: `Authorization: Bearer $BUFFER_API_KEY`.

| Capability | API | If it fails |
| --- | --- | --- |
| List channels | `channels` | Sync reports the error. Local data stays. |
| List posts and per-post metrics | `posts` (cursor pages) | Same. Metrics need the `insightsRead` scope on the personal key. App OAuth clients cannot read metrics. |
| Aggregated metrics | `aggregatedPostMetrics` | Stored on the sync run when it succeeds. The window is capped at 365 days by Buffer, and sent posts older than about two years are deleted on Buffer’s side. The charts use the local history, not this aggregate. |
| List ideas | `ideas` | Post sync still commits. The message says ideas failed. |
| Create a draft | `createPost` with `saveToDraft: true` | The copy is still saved in this app. The screen says Buffer was not called. |
| Create an idea | `createIdea` | Same. The local idea is kept. |

There is no code path for queue, schedule, share now, or publish. A daily sync is read-only.

Default organization and channels (override with env vars):

- Organization `68125e8099360c933053c318`
- LinkedIn `68125eab3dcfffe9e720a162`
- X `681260a43dcfffe9e7428db7`
- Threads `6a551c8c80cc80cdcaac5399`

## Run locally

From this directory:

```bash
cp .env.example .env.local
# set APP_PASSWORD
npm install
npm run dev
```

With no `DATABASE_URL`, the first launch writes `data/store.json` from the Notion export in `data/notion/` (164 posts, 120 hooks, 10 formats, 3 goals, 36 source pieces). That file is gitignored. The export itself is committed and is the default whenever the database is empty.

```bash
npm run seed:real     # replace the real dataset with the Notion export
npm run seed:sample   # write a separate sample dataset
CCC_DATASET=sample npm run dev   # boot the sample dataset
```

Sample rows are titled `[Sample]` and the app shows a banner. They are never mixed into the Notion dataset. Do not treat sample numbers as real.

`npm test` runs the Buffer client against mocked responses, the Notion import, the generic CSV schema, the ET date math, and a mocked sync.

`npm run build` produces the production build.

## Environment

| Variable | Required | Purpose |
| --- | --- | --- |
| `APP_PASSWORD` | Yes | Single-user password. The session cookie is an HMAC of this value. The cookie is `Secure` when `VERCEL=1` (or `COOKIE_SECURE=1`). |
| `DATABASE_URL` | Production | Postgres connection string. Supabase: Project Settings → Database → URI. Use the direct or pooler URI; SSL is required unless the host is localhost. |
| `BUFFER_API_KEY` | For Buffer | Personal key from [publish.buffer.com/settings/api](https://publish.buffer.com/settings/api). Server-side only. |
| `BUFFER_ORGANIZATION_ID` | No | Defaults to the organization above. |
| `BUFFER_LINKEDIN_CHANNEL_ID` | No | Default above. |
| `BUFFER_X_CHANNEL_ID` | No | Default above. |
| `BUFFER_THREADS_CHANNEL_ID` | No | Default above. |
| `CRON_SECRET` | For cron | Vercel sends `Authorization: Bearer $CRON_SECRET` to the daily job. |
| `CCC_DATASET` | No | Set to `sample` to use the labeled fake dataset. |

Leave `DATABASE_URL` unset locally to use the JSON file. On Vercel the filesystem is not durable, so production needs `DATABASE_URL`. The app stores one JSON document per dataset in `content_command_center` (`id = 1` real, `id = 2` sample).

## Deploy on Vercel

1. Import the repo. Set the project root to `content-command-center`.
2. Set `APP_PASSWORD`, `DATABASE_URL`, `CRON_SECRET`, and `BUFFER_API_KEY`.
3. `vercel.json` schedules `GET /api/cron/sync` at 11:15 UTC every day. Vercel Cron only runs on production deployments, and only when `CRON_SECRET` is set.
4. The Sync button in the app runs the same pull for a signed-in session.

The job reads channels, posts, metrics, ideas, and a 30-day aggregate. It matches posts on `bufferPostId` (the Notion export already has those ids). Editorial fields already on a Notion row — title, pillar, hook, format — are kept. New Buffer drafts show up as Drafting. New Buffer ideas show up in the idea bank.

## Import schema

### Notion export

`data/notion/` is the Nov 29 2026 export. `npm run seed:real` and the empty-database bootstrap load it. The Import page accepts the same JSON files (together or one at a time) and upserts on `notion_id`.

Notes from the export: `reach_impressions` is Notion’s Impressions. `reach` is a separate column. Reposts and URL were empty. Dates are UTC. `*_ids` join to `notion_id`. Some `draft_text` values end with “full text in page”; that is all the export contained. Formula columns were not in the export.

### Generic CSV or JSON

One object or row per post:

```
title, date, channel, pillar, format, hook, status, reach/impressions, reach, reactions, comments, reposts, url
```

Also accepted: `impressions`, `reach_impressions`, `body` / `draft_text`, `notes`, `impact`, `ease`. Channel may be a list separated by semicolons (`LinkedIn; Substack`). `Twitter` maps to X. Status is Idea, Drafting, Scheduled, Posted, or Follow-up. A date-only value is a calendar date. An ISO timestamp is an instant, displayed in ET.

Matching: same URL, otherwise same title and calendar day. Empty metric cells do not wipe stored numbers. Unmatched rows are created.

Use the same file for Instagram or Substack history. Or use **Log metrics** and leave “Existing post” blank to add one row.

## What the app computes

Notion’s formula fields were not exported. The app computes them:

- **Engagement rate** = (reactions + comments + reposts) / impressions, as a percent. Null reposts count as 0. If impressions are missing and a Buffer sync stored `engagementRate`, that Buffer percent is shown and labeled. Reach is not the denominator.
- **Above median** compares a post’s rate with the median rate of posts that have one.
- **Score** (ideas) = impact × ease, each 1–5. High ≥ 16, medium ≥ 8.
- **Stale** = an Idea or Draft that has not been touched in 14 days.
- **Stuck in Drafting** = status Drafting and untouched for 7 days.
- **Repurpose ready** = Posted, not marked repurposed, and 30+ days old.
- **Weekday and hour** use America/New_York.
- **LinkedIn posts this month** counts Posted and Follow-up rows on LinkedIn, dated this month in ET, on Body, Business, or Room. Target 9, 3 per pillar.
- **Athletic & Aware** uses the manual count (Substack has no API).
- **Inquiries** count rows that are not “passed”, toward 2 by June 30, 2027.

Analytics trends group posts by the month they were published. Each sync also stores a daily metric snapshot so later drift can be compared. Buffer’s own aggregate is kept on the sync record; it is not drawn as if it were the historical series.

## Sections

- **Home** — greeting, streak and goal from stored posts, weekly pulse, latest drafts, upcoming planned posts.
- **Publish** — queue time slots, drafts, and sent posts, plus week and month calendar. Add to Queue, Next Available, and Schedule Post stay disabled.
- **Create** — ideas board (Unassigned, To Do, In Progress, Done). Templates and Feeds are placeholders.
- **Insights** — range, summary, top posts, and performance from stored metrics. No follower chart, because follower counts are not stored.
- **Composer** — write, pick channels, save a Buffer draft. Save Draft is the only action that runs.
- **Goals** — the three targets plus the inquiries tracker, linked from the organization menu.
- **Hooks & formats** — the library and the ten shapes.
- **Source pieces** — pillar pieces, with linked posts against the repurpose target.
- **Import** — Notion files and the generic schema.
