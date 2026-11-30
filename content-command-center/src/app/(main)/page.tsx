import Link from "next/link";
import { Bar, Bolt, PillarChip, StatusChip } from "@/components/bits";
import { getDb } from "@/lib/get-db";
import { goalProgress, isStuckDrafting, linkedInProgress, nextDue, pipeline } from "@/lib/metrics";
import { selectPlanningWeek } from "@/lib/metrics";
import { calendarDaysBetween, formatLongDate, formatRange, formatShortDate, formatTimeEt, isoToKey, zonedKey } from "@/lib/time";
import type { Pillar, Post } from "@/lib/types";
import { isChannel, isPillar } from "@/lib/types";

export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const now = new Date();
  const pillar = isPillar(params.pillar) ? params.pillar : null;
  const channel = isChannel(params.channel) ? params.channel : null;
  const stage = params.stage ?? "all";
  const scoped = channel ? db.posts.filter((post) => post.channels.includes(channel)) : db.posts;
  const week = selectPlanningWeek(now, scoped, db.settings.weeklyPostTarget, pillar);
  const due = nextDue(now, scoped, pillar);
  const cards = pipeline(scoped, stage, pillar);
  const counts = countStages(scoped, pillar);
  const drafting = scoped.filter((post) => post.status === "Drafting" && (!pillar || post.pillar === pillar));
  const stuck = drafting.filter((post) => isStuckDrafting(post, now));
  const todayKey = zonedKey(now);
  const posted = scoped
    .filter((post) => post.status === "Posted" && post.date && (!pillar || post.pillar === pillar))
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const recent = posted.filter((post) => {
    const key = isoToKey(post.date);
    if (!key) return false;
    const days = calendarDaysBetween(key, todayKey);
    return days >= 0 && days <= 7;
  });
  const last = posted[0];
  const goals = [...db.goals].sort((a, b) => a.order - b.order);

  return (
    <>
      <p className="lede">{db.settings.tagline}</p>

      <section className="actions">
        <Link className="action primary" href={query({ idea: "1", pillar, channel })}>
          <span className="action-icon">
            <Bolt size={16} />
          </span>
          <span>
            <strong>New idea</strong>
            <span>Drop it in the idea bank</span>
          </span>
        </Link>
        <Link className="action" href={query({ compose: "1", pillar, channel })}>
          <span className="action-icon">✎</span>
          <span>
            <strong>Draft a post</strong>
            <span>Start from a format</span>
          </span>
        </Link>
        <Link className="action" href={query({ metrics: "1", pillar, channel })}>
          <span className="action-icon">▮</span>
          <span>
            <strong>Log metrics</strong>
            <span>Reach, comments, inquiries</span>
          </span>
        </Link>
      </section>

      <section className="card week-card">
        <div className="week-head">
          <h2>
            {week.label} · {formatRange(week.start, week.end)}
          </h2>
          <span className="muted">
            {week.planned} of {week.weeklyTarget} planned · {week.shipped} shipped
          </span>
        </div>
        <div className="week-grid">
          {week.days.map((day) => (
            <div className="day-col" key={day}>
              <div className="dow">{formatLongDate(day).split(" ")[0]}</div>
              <div className="dom">{formatShortDate(day)}</div>
              <div className="slot">
                {(week.byDay[day] ?? []).map((post) => (
                  <Link key={post.id} href={`/posts/${post.id}`} className={`pill ${post.pillar?.toLowerCase() ?? ""}`}>
                    {post.title}
                    <small>{formatTimeEt(post.date)?.replace(" ET", "")}</small>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="goals">
        {goals.map((goal) => {
          const progress = goalProgress(db, goal, now);
          const linked = goal.kind === "linkedin_posts" ? linkedInProgress(db.posts, goal, now) : null;
          return (
            <article className="goal card" key={goal.id}>
              <div className="goal-top">
                <h3>{goal.name}</h3>
                <span className="count">
                  {progress.current} / {progress.target}
                </span>
              </div>
              <Bar value={progress.current} max={progress.target} hot={progress.current > 0} />
              {linked ? (
                <div className="pillar-pills">
                  {linked.byPillar.map((item) => (
                    <span key={item.pillar} className={`mini ${item.pillar.toLowerCase()}`}>
                      {item.pillar} {item.count}/{item.target}
                    </span>
                  ))}
                </div>
              ) : null}
              {goal.note ? <p className="fine">{goal.note}</p> : null}
            </article>
          );
        })}
      </section>

      <section className="today-grid">
        <article className="card today">
          {due ? (
            <>
              <div className="due">
                <span>★ Next due · {formatLongDate(isoToKey(due.date))}, {formatTimeEt(due.date)}</span>
              </div>
              <div className="today-body">
                <h2>
                  <Link href={`/posts/${due.id}`}>{due.title}</Link>
                </h2>
                <div className="chips">
                  <StatusChip status={due.status} />
                  <PillarChip pillar={due.pillar} />
                  {due.mediaFormat ? <span className="chip">{due.mediaFormat}</span> : null}
                </div>
                {due.hook ? <p className="hook-line">Hook: {due.hook}</p> : null}
              </div>
            </>
          ) : (
            <div className="today-body">
              <h2>Nothing dated ahead</h2>
              <p className="muted">Add a date to an idea when you want it on the week strip.</p>
            </div>
          )}
        </article>
        <div className="stack">
          <article className="card check">
            <h3>Stuck in Drafting 7+ days</h3>
            {stuck.length === 0 ? <p className="ok">Nothing stuck</p> : <p className="warn">{stuck.length} stuck</p>}
            <p className="muted">{drafting.length} posts in Drafting right now</p>
            {stuck.length ? (
              <ul>
                {stuck.slice(0, 3).map((post) => (
                  <li key={post.id}>
                    <Link href={`/posts/${post.id}`}>{post.title}</Link>
                  </li>
                ))}
              </ul>
            ) : null}
          </article>
          <article className="card check">
            <h3>Reply to comments</h3>
            {recent.length === 0 ? <p className="ok">Nothing new</p> : <p className="warn">{recent.length} posts this week</p>}
            <p className="muted">
              {recent.length === 0
                ? `No posts in the last 7 days${last ? ` · last post ${formatShortDate(isoToKey(last.date))}` : ""}`
                : recent.filter((post) => (post.comments ?? 0) > 0).length
                  ? `${recent.filter((post) => (post.comments ?? 0) > 0).length} with comments`
                  : "No comments on this week's posts"}
            </p>
          </article>
        </div>
      </section>

      <div className="section-head">
        <h2>Pipeline</h2>
        <div className="filters">
          <Filter href={query({ pillar, channel })} active={stage === "all"}>
            All
          </Filter>
          <Filter href={query({ pillar, channel, stage: "ideas" })} active={stage === "ideas"}>
            Ideas {counts.Idea}
          </Filter>
          <Filter href={query({ pillar, channel, stage: "drafting" })} active={stage === "drafting"}>
            Drafting {counts.Drafting}
          </Filter>
          <Filter href={query({ pillar, channel, stage: "scheduled" })} active={stage === "scheduled"}>
            Scheduled {counts.Scheduled}
          </Filter>
          <Filter href={query({ pillar, channel, stage: "posted" })} active={stage === "posted"}>
            Published {counts.Posted}
          </Filter>
        </div>
      </div>
      <div className="pipeline">
        {cards.map((post) => (
          <article key={post.id} className={`pipe ${post.pillar?.toLowerCase() ?? ""}`}>
            <Link href={`/posts/${post.id}`}>
              <h3>{post.title}</h3>
              <div className="chips">
                <StatusChip status={post.status} />
                <PillarChip pillar={post.pillar} />
                {post.mediaFormat ? <span className="chip">{post.mediaFormat}</span> : null}
              </div>
              <span className="when">{post.date ? formatShortDate(isoToKey(post.date)) : "No date"}</span>
            </Link>
          </article>
        ))}
      </div>
    </>
  );
}

function Filter({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={active ? "filter active" : "filter"}>
      {children}
    </Link>
  );
}

function query(values: { pillar?: Pillar | null; channel?: string | null; stage?: string; idea?: string; compose?: string; metrics?: string }) {
  const params = new URLSearchParams();
  if (values.channel) params.set("channel", values.channel);
  if (values.pillar) params.set("pillar", values.pillar);
  if (values.stage) params.set("stage", values.stage);
  if (values.idea) params.set("idea", values.idea);
  if (values.compose) params.set("compose", values.compose);
  if (values.metrics) params.set("metrics", values.metrics);
  const queryString = params.toString();
  return queryString ? `/?${queryString}` : "/";
}

function countStages(posts: Post[], pillar: Pillar | null) {
  const scoped = posts.filter((post) => !pillar || post.pillar === pillar);
  return {
    Idea: scoped.filter((post) => post.status === "Idea").length,
    Drafting: scoped.filter((post) => post.status === "Drafting").length,
    Scheduled: scoped.filter((post) => post.status === "Scheduled").length,
    Posted: scoped.filter((post) => post.status === "Posted").length,
  };
}
