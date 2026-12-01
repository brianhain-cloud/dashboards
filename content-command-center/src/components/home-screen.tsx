import Link from "next/link";
import { SyncMenu } from "./sync-button";
import { addDaysKey, formatKey, isoToKey, weekdayOfKey, zonedKey, zonedParts } from "@/lib/time";
import { TIMEZONE, type Format, type Post } from "@/lib/types";

export function HomeScreen({
  owner,
  posts,
  formats,
  goal,
  syncLabel,
}: {
  owner: string;
  posts: Post[];
  formats: Format[];
  goal: { current: number; target: number } | null;
  syncLabel: string;
}) {
  const now = new Date();
  const today = zonedKey(now);
  const hour = zonedParts(now).hour;
  const hello = hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";
  const first = owner.split(" ")[0] || owner;
  const weekStart = addDaysKey(today, -weekdayOfKey(today));
  const prevStart = addDaysKey(weekStart, -7);
  const prevEnd = addDaysKey(weekStart, -1);
  const shipped = posts.filter((post) => post.status === "Posted" || post.status === "Follow-up");
  const inRange = (post: Post, start: string, end: string) => {
    const key = isoToKey(post.date);
    return !!key && key >= start && key <= end;
  };
  const thisWeek = shipped.filter((post) => inRange(post, weekStart, today));
  const prevWeek = shipped.filter((post) => inRange(post, prevStart, prevEnd));
  const sum = (rows: Post[], field: "comments" | "reactions") => rows.reduce((total, post) => total + (post[field] ?? 0), 0);
  const drafts = posts.filter((post) => post.status === "Drafting").slice(0, 2);
  const upcoming = posts
    .filter((post) => post.status === "Scheduled")
    .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"))
    .slice(0, 4);
  let streak = 0;
  for (let key = today; shipped.some((post) => isoToKey(post.date) === key); key = addDaysKey(key, -1)) streak += 1;
  const dateLabel = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(now);
  const rangeLabel = `${formatKey(weekStart, { month: "short", day: "numeric" })} – ${formatKey(today, { month: "short", day: "numeric" })}`;

  return (
    <div>
      <div className="home-top">
        <div>
          <h1 className="home-greet">
            {hello}, {first}!
          </h1>
          <p className="home-date">{dateLabel}</p>
        </div>
        <SyncMenu initial={syncLabel} />
      </div>
      <div className="stat-pills">
        <article className="stat-pill">
          <i aria-hidden="true" />
          <div>
            <span>Week streak</span>
            <b>{streak}</b>
            <em>{streak ? "Posted on consecutive days" : "Post today, start a streak"}</em>
          </div>
        </article>
        <article className="stat-pill">
          <i aria-hidden="true" />
          <div>
            <span>Posting goal</span>
            <b>{goal ? `${goal.current}/${goal.target}` : "—"}</b>
            <em>{goal && goal.current > 0 ? `${goal.current} of ${goal.target} this month` : "No goals met yet"}</em>
          </div>
        </article>
        <article className="stat-pill">
          <i aria-hidden="true" />
          <div>
            <span>Comments</span>
            <b>{sum(thisWeek, "comments")}</b>
            <em>On posts from this week</em>
          </div>
        </article>
      </div>
      <div className="section-label">
        <h2>Weekly pulse</h2>
        <p>
          {rangeLabel} · compared to previous week
        </p>
      </div>
      <div className="pulse">
        <Pulse label="Posts" current={thisWeek.length} previous={prevWeek.length} />
        <Pulse label="Reactions" current={sum(thisWeek, "reactions")} previous={sum(prevWeek, "reactions")} />
        <Pulse label="Comments" current={sum(thisWeek, "comments")} previous={sum(prevWeek, "comments")} />
      </div>
      <div className="section-label">
        <h2>Latest drafts</h2>
        <p>{drafts.length} saved</p>
      </div>
      <div className="two">
        {drafts[0] ? (
          <Link href={`/posts/${drafts[0].id}`} className="draft-card">
            <strong>{drafts[0].title}</strong>
            <p>{drafts[0].body}</p>
          </Link>
        ) : (
          <div className="empty-block">
            <h2>No drafts in progress</h2>
            <p>Your latest drafts will show here.</p>
          </div>
        )}
        {drafts[1] ? (
          <Link href={`/posts/${drafts[1].id}`} className="draft-card">
            <strong>{drafts[1].title}</strong>
            <p>{drafts[1].body}</p>
          </Link>
        ) : (
          <div className="empty-block">
            <h2>No more drafts in progress</h2>
            <p>Your latest drafts will show here.</p>
          </div>
        )}
      </div>
      <div className="split-2">
        <section className="draft-card">
          <div className="section-label" style={{ marginTop: 0 }}>
            <h2>Up next</h2>
            <p>{upcoming.length} scheduled</p>
          </div>
          {upcoming.length ? (
            upcoming.map((post) => (
              <Link key={post.id} href={`/posts/${post.id}`} className="up-item">
                <strong>{post.title}</strong>
                <p>
                  {post.channels[0] ?? "Channel"} · {isoToKey(post.date) ?? "No date"}
                </p>
              </Link>
            ))
          ) : (
            <div className="empty-block">
              <h2>No posts scheduled yet</h2>
              <p>You’ll see upcoming posts here.</p>
              <p>
                <Link className="btn-outline" href="/publish?compose=1">
                  Create Post
                </Link>
              </p>
            </div>
          )}
        </section>
        <section className="draft-card">
          <div className="section-label" style={{ marginTop: 0 }}>
            <h2>Comments</h2>
          </div>
          <div className="empty-block">
            <h2>No comment inbox</h2>
            <p>Comment counts stay on each sent post. This workspace does not pull reply text.</p>
          </div>
        </section>
      </div>
      {formats.length ? (
        <>
          <div className="section-label">
            <h2>Templates</h2>
            <Link href="/hooks">Formats</Link>
          </div>
          <div className="template-row">
            {formats.slice(0, 4).map((format) => (
              <Link key={format.id} href="/hooks" className="template-card">
                <strong>{format.name}</strong>
                <p className="muted">{format.description}</p>
              </Link>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}

function Pulse({ label, current, previous }: { label: string; current: number; previous: number }) {
  let delta: string | null = null;
  if (previous > 0) {
    const pct = Math.round(((current - previous) / previous) * 100);
    delta = `${pct > 0 ? "+" : ""}${pct}% vs last week`;
  } else if (current === 0) {
    delta = "0 vs last week";
  }
  return (
    <article>
      <span>{label}</span>
      <strong>{current.toLocaleString("en-US")}</strong>
      {delta ? <em>{delta}</em> : null}
    </article>
  );
}
