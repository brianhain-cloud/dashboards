import Link from "next/link";
import { ChannelDot, PillarChip } from "./bits";
import { duplicatePost, deletePost } from "@/app/actions";
import { asFormAction } from "@/lib/form-action";
import { formatLongDate, formatRange, formatShortDate, formatTimeEt, isoToKey, monthGrid, addDaysKey } from "@/lib/time";
import type { ChannelKey, Post } from "@/lib/types";

export function PublishScreen({
  posts,
  channel,
  tab,
  view,
  weekStart,
  month,
}: {
  posts: Post[];
  channel: ChannelKey | null;
  tab: "queue" | "drafts" | "sent";
  view: "list" | "calendar";
  weekStart: string;
  month: string;
}) {
  const title = channel ?? "All channels";
  const queueCount = posts.filter((post) => post.status === "Scheduled").length;
  const filtered = posts.filter((post) => {
    if (tab === "queue") return post.status === "Scheduled";
    if (tab === "drafts") return post.status === "Drafting";
    return post.status === "Posted" || post.status === "Follow-up";
  });
  const base = new URLSearchParams();
  if (channel) base.set("channel", channel);
  const href = (extra: Record<string, string>) => {
    const next = new URLSearchParams(base);
    for (const [key, value] of Object.entries(extra)) next.set(key, value);
    const built = next.toString();
    return built ? `/?${built}` : "/";
  };

  return (
    <div className="publish">
      <header className="pub-head">
        <div>
          <h1>{title}</h1>
          <p>{queueCount} in queue</p>
        </div>
        <Link className="btn primary" href={href({ compose: "1" })}>
          New post
        </Link>
      </header>
      <div className="pub-bar">
        <div className="seg">
          <Link href={href({ tab: "queue", view: "list" })} className={tab === "queue" && view === "list" ? "active" : ""}>
            Queue
          </Link>
          <Link href={href({ tab: "drafts", view: "list" })} className={tab === "drafts" && view === "list" ? "active" : ""}>
            Drafts
          </Link>
          <Link href={href({ tab: "sent", view: "list" })} className={tab === "sent" && view === "list" ? "active" : ""}>
            Sent
          </Link>
        </div>
        <div className="seg">
          <Link href={href({ tab, view: "list" })} className={view === "list" ? "active" : ""}>
            List
          </Link>
          <Link href={href({ view: "calendar" })} className={view === "calendar" ? "active" : ""}>
            Calendar
          </Link>
        </div>
      </div>
      {view === "calendar" ? (
        <CalendarGrid posts={posts} weekStart={weekStart} month={month} channel={channel} />
      ) : filtered.length === 0 ? (
        <div className="feed-empty">
          <h2>No {tab === "sent" ? "sent posts" : tab} yet</h2>
          <p>Save a draft from New post. This app cannot add to the queue or share now.</p>
        </div>
      ) : (
        <div className="feed">
          {group(filtered).map((day) => (
            <section key={day.key}>
              <h2 className="day-label">{day.label}</h2>
              {day.posts.map((post) => (
                <article key={post.id} className="b-card">
                  <div className="b-card-top">
                    <ChannelDot channel={post.channels[0] ?? "LinkedIn"} />
                    <strong>{post.channels[0] ?? "Channel"}</strong>
                    <time>{formatTimeEt(post.date) ?? "No time"}</time>
                    {post.pillar ? <PillarChip pillar={post.pillar} /> : null}
                  </div>
                  <p>{post.body || post.title}</p>
                  {post.mediaFormat && post.mediaFormat !== "Text" ? <div className="b-media">{post.mediaFormat}</div> : null}
                  <div className="b-actions">
                    <Link href={`/posts/${post.id}`}>Edit</Link>
                    <form action={asFormAction(duplicatePost)}>
                      <input type="hidden" name="id" value={post.id} />
                      <button type="submit">Duplicate</button>
                    </form>
                    <form action={asFormAction(deletePost)}>
                      <input type="hidden" name="id" value={post.id} />
                      <button type="submit">Delete</button>
                    </form>
                    <span className="b-disabled" title="Drafts only. This app cannot queue or publish.">
                      Add to queue
                    </span>
                    <span className="b-disabled" title="Drafts only. This app cannot queue or publish.">
                      Share now
                    </span>
                  </div>
                </article>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function CalendarGrid({
  posts,
  weekStart,
  month,
  channel,
}: {
  posts: Post[];
  weekStart: string;
  month: string;
  channel: ChannelKey | null;
}) {
  const params = new URLSearchParams();
  if (channel) params.set("channel", channel);
  params.set("view", "calendar");
  const end = addDaysKey(weekStart, 6);
  const days = Array.from({ length: 7 }, (_, index) => addDaysKey(weekStart, index));
  const prev = addDaysKey(weekStart, -7);
  const next = addDaysKey(weekStart, 7);
  const link = (start: string) => {
    const nextParams = new URLSearchParams(params);
    nextParams.set("start", start);
    return `/?${nextParams.toString()}`;
  };
  return (
    <div className="panel">
      <div className="toolbar">
        <Link className="btn" href={link(prev)}>
          Previous
        </Link>
        <strong>{formatRange(weekStart, end)}</strong>
        <Link className="btn" href={link(next)}>
          Next
        </Link>
        <Link className="btn" href={`/?view=calendar&month=${month}${channel ? `&channel=${channel}` : ""}`}>
          Month
        </Link>
      </div>
      <div className="cal-week">
        {days.map((day) => (
          <section key={day} className="cal-day">
            <header>
              <div className="dow">{formatLongDate(day).split(" ")[0]}</div>
              <div className="dom">{formatShortDate(day)}</div>
            </header>
            {posts
              .filter((post) => isoToKey(post.date) === day && post.status !== "Posted" && post.status !== "Follow-up")
              .map((post) => (
                <Link key={post.id} href={`/posts/${post.id}`} className="event">
                  <small>{formatTimeEt(post.date)?.replace(" ET", "")}</small>
                  <strong>{post.title}</strong>
                </Link>
              ))}
          </section>
        ))}
      </div>
      <details>
        <summary className="muted">Month</summary>
        <div className="month-grid">
          {monthGrid(month).map((cell) => (
            <div key={cell.key} className={cell.inMonth ? "month-cell" : "month-cell off"}>
              {cell.inMonth ? <div className="num">{Number(cell.key.slice(8))}</div> : null}
              {cell.inMonth
                ? posts
                    .filter((post) => isoToKey(post.date) === cell.key)
                    .slice(0, 3)
                    .map((post) => (
                      <Link key={post.id} href={`/posts/${post.id}`} className="mini-event">
                        {post.title}
                      </Link>
                    ))
                : null}
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}

function group(posts: Post[]) {
  const groups: { key: string; label: string; posts: Post[] }[] = [];
  const sorted = [...posts].sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
  for (const post of sorted) {
    const key = isoToKey(post.date) ?? "none";
    const label = key === "none" ? "No date" : formatLongDate(key);
    const existing = groups.find((item) => item.key === key);
    if (existing) existing.posts.push(post);
    else groups.push({ key, label, posts: [post] });
  }
  return groups;
}
