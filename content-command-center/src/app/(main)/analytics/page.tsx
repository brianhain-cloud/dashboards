import Link from "next/link";
import { NetworkAvatar } from "@/components/bits";
import { Icon } from "@/components/icons";
import { getDb } from "@/lib/get-db";
import { buildAnalytics, engagementRate, formatNumber, formatPercent, linkedInProgress } from "@/lib/metrics";
import { addDaysKey, formatKey, isoToKey, zonedKey } from "@/lib/time";
import { BUFFER_CHANNELS, isChannel, isPillar, type Post } from "@/lib/types";

export const metadata = { title: "Insights" };

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const now = new Date();
  const today = zonedKey(now);
  const pillar = isPillar(params.pillar) ? params.pillar : null;
  const channel = isChannel(params.channel) ? params.channel : null;
  const custom = Boolean(params.from || params.to);
  const range = custom ? "custom" : params.range === "7" || params.range === "mtd" || params.range === "30" ? params.range : "30";
  const startKey = custom
    ? params.from && /^\d{4}-\d{2}-\d{2}$/.test(params.from)
      ? params.from
      : "1970-01-01"
    : range === "7"
      ? addDaysKey(today, -6)
      : range === "mtd"
        ? `${today.slice(0, 7)}-01`
        : addDaysKey(today, -29);
  const endKey = custom && params.to && /^\d{4}-\d{2}-\d{2}$/.test(params.to) ? params.to : today;
  const length = Math.max(1, daysBetween(startKey, endKey) + 1);
  const prevEnd = addDaysKey(startKey, -1);
  const prevStart = addDaysKey(prevEnd, -(length - 1));

  const inWindow = (post: Post, start: string, end: string) => {
    const key = isoToKey(post.date);
    return !!key && key >= start && key <= end;
  };
  const base = db.posts.filter((post) => {
    if (pillar && post.pillar !== pillar) return false;
    if (channel && !post.channels.includes(channel)) return false;
    return true;
  });
  const current = base.filter((post) => inWindow(post, startKey, endKey));
  const previous = base.filter((post) => inWindow(post, prevStart, prevEnd));
  const model = buildAnalytics(current, db.formats);
  const prevModel = buildAnalytics(previous, db.formats);
  const query = `${channel ? `&channel=${channel}` : ""}${pillar ? `&pillar=${pillar}` : ""}`;
  const goal = db.goals.find((item) => item.kind === "linkedin_posts");
  const progress = goal ? linkedInProgress(db.posts, goal, now) : null;
  const shortfall = progress ? Math.max(0, progress.target - progress.total) : null;
  const networks = BUFFER_CHANNELS.filter((key) => !channel || key === channel);

  return (
    <div>
      <header className="pub-top">
        <div className="pub-title">
          <Icon name="insights" size={18} />
          <h1>Insights</h1>
        </div>
      </header>
      <div className="insight-bar">
        <div className="range">
          <Link href={`/analytics?range=7${query}`} className={!custom && range === "7" ? "on" : ""}>
            7 Days
          </Link>
          <Link href={`/analytics?range=30${query}`} className={!custom && range === "30" ? "on" : ""}>
            30 Days
          </Link>
          <Link href={`/analytics?range=mtd${query}`} className={!custom && range === "mtd" ? "on" : ""}>
            Month to Date
          </Link>
          <span className={custom ? "on" : ""}>Custom</span>
        </div>
        <form className="range" method="get">
          {channel ? <input type="hidden" name="channel" value={channel} /> : null}
          {pillar ? <input type="hidden" name="pillar" value={pillar} /> : null}
          <input type="date" name="from" defaultValue={params.from ?? startKey} aria-label="From" />
          <input type="date" name="to" defaultValue={params.to ?? endKey} aria-label="To" />
          <button className="btn-outline" type="submit">
            Apply
          </button>
        </form>
      </div>
      <div className="tab-tools" style={{ justifyContent: "flex-end", display: "flex", gap: 8, marginTop: 8 }}>
        <details className="drop">
          <summary className="tz">
            <Icon name="filter" size={14} /> {channel ?? "Channels"}
          </summary>
          <div className="drop-menu">
            <Link href={`/analytics?range=${range}${pillar ? `&pillar=${pillar}` : ""}`}>All channels</Link>
            {BUFFER_CHANNELS.map((key) => (
              <Link key={key} href={`/analytics?range=${range}&channel=${key}${pillar ? `&pillar=${pillar}` : ""}`}>
                {key}
              </Link>
            ))}
          </div>
        </details>
        <details className="drop">
          <summary className="tz">
            <Icon name="tag" size={14} /> {pillar ?? "Tags"}
          </summary>
          <div className="drop-menu">
            <Link href={`/analytics?range=${range}${channel ? `&channel=${channel}` : ""}`}>All tags</Link>
            {["Body", "Business", "Room", "Personal"].map((key) => (
              <Link key={key} href={`/analytics?range=${range}&pillar=${key}${channel ? `&channel=${channel}` : ""}`}>
                {key}
              </Link>
            ))}
          </div>
        </details>
      </div>
      {shortfall != null && shortfall > 0 ? (
        <div className="takeaway">
          <div>
            <h2>Continue toward your posting goal</h2>
            <p>
              You’re {shortfall} {shortfall === 1 ? "post" : "posts"} short of the {progress?.target} LinkedIn posts goal this month.
            </p>
          </div>
          <Link className="btn-outline" href="/publish?compose=1">
            Create a Post
          </Link>
        </div>
      ) : null}
      <section className="insight-section">
        <h2>
          Summary <span className="muted">{formatKey(startKey, { month: "short", day: "numeric" })} – {formatKey(endKey, { month: "short", day: "numeric", year: "numeric" })}</span>
        </h2>
        <div className="insight-inner summary-grid">
          <Stat label="Posts" current={model.posts.length} previous={prevModel.posts.length} />
          <Stat label="Reactions" current={model.totals.reactions} previous={prevModel.totals.reactions} />
          <Stat label="Comments" current={model.totals.comments} previous={prevModel.totals.comments} />
          <Stat label="Eng. Rate" current={model.totals.medianRate} previous={prevModel.totals.medianRate} percent />
        </div>
      </section>
      <section className="insight-section">
        <h2>Top 5 posts</h2>
        <div className="insight-inner">
          {model.topByImpressions.filter((post) => post.impressions != null).slice(0, 5).length ? (
            model.topByImpressions.slice(0, 5).map((post) => (
              <Link key={post.id} href={`/posts/${post.id}`} className="top-row">
                <span>
                  <b>{post.title}</b>
                  <span className="muted"> · {post.channels[0] ?? "Channel"}</span>
                </span>
                <span>{formatNumber(post.impressions)} impressions</span>
              </Link>
            ))
          ) : (
            <div className="empty-block">
              <h2>No posts found in this range</h2>
              <p>Try another date range.</p>
            </div>
          )}
        </div>
      </section>
      <section className="insight-section">
        <h2>Performance</h2>
        <div className="insight-inner">
          <table className="perf">
            <thead>
              <tr>
                <th>Channel</th>
                <th className="num">Posts</th>
                <th className="num">Reactions</th>
                <th className="num">Comments</th>
                <th className="num">Eng. Rate</th>
              </tr>
            </thead>
            <tbody>
              {networks.map((key) => {
                const row = model.channels.find((item) => item.key === key);
                return (
                  <tr key={key}>
                    <td>
                      <span className="via">
                        <NetworkAvatar channel={key} size={20} /> {key}
                      </span>
                    </td>
                    <td className="num">{row?.posts ?? 0}</td>
                    <td className="num">{formatNumber(row?.reactions ?? 0)}</td>
                    <td className="num">{formatNumber(row?.comments ?? 0)}</td>
                    <td className="num">{formatPercent(row?.medianRate ?? null)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="insight-section">
        <h2>Posts</h2>
        <div className="insight-inner">
          {model.posts.length ? (
            model.posts.slice(0, 8).map((post) => (
              <Link key={post.id} href={`/posts/${post.id}`} className="top-row">
                <span>{post.title}</span>
                <span className="muted">
                  {formatKey(isoToKey(post.date) ?? today, { month: "short", day: "numeric" })} · {formatPercent(engagementRate(post).value)}
                </span>
              </Link>
            ))
          ) : (
            <div className="empty-block">
              <h2>No posts in this range</h2>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function Stat({ label, current, previous, percent = false }: { label: string; current: number | null; previous: number | null; percent?: boolean }) {
  const shown = percent ? formatPercent(current) : formatNumber(current ?? 0);
  let delta: string | null = null;
  if (previous != null && previous > 0 && current != null) {
    const pct = Math.round(((current - previous) / previous) * 100);
    delta = `${pct > 0 ? "+" : ""}${pct}%`;
  }
  return (
    <article>
      <span>{label}</span>
      <strong>{shown}</strong>
      {delta ? <em>{delta}</em> : null}
    </article>
  );
}

function daysBetween(start: string, end: string): number {
  const [sy, sm, sd] = start.split("-").map(Number);
  const [ey, em, ed] = end.split("-").map(Number);
  return Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86_400_000);
}
