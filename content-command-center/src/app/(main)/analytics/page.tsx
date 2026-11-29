import Link from "next/link";
import { BreakdownChart, TrendChart } from "@/components/charts";
import { getDb } from "@/lib/get-db";
import { buildAnalytics, engagementRate, formatNumber, formatPercent } from "@/lib/metrics";
import { formatShortDate, isoToKey } from "@/lib/time";
import { CHANNELS, isChannel, isPillar } from "@/lib/types";

export const metadata = { title: "Analytics" };

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const pillar = isPillar(params.pillar) ? params.pillar : null;
  const channel = isChannel(params.channel) ? params.channel : null;
  const range = params.range === "90" ? "90" : "all";
  const now = new Date();
  const cutoff = range === "90" ? now.getTime() - 90 * 86_400_000 : null;
  const posts = db.posts.filter((post) => {
    if (pillar && post.pillar !== pillar) return false;
    if (channel && !post.channels.includes(channel)) return false;
    if (cutoff && post.date && new Date(post.date).getTime() < cutoff) return false;
    return true;
  });
  const model = buildAnalytics(posts, db.formats);
  const pillarQuery = pillar ? `&pillar=${pillar}` : "";

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Analytics</h1>
        <p>
          {model.withImpressions} of {model.posts.length} posted rows have impressions. Engagement rate is computed here as (reactions + comments + reposts) ÷ impressions. Reposts were empty in the Notion export, so they count as zero until you log them. Reach is shown separately and is not the denominator.
        </p>
      </header>
      <div className="toolbar">
        <div className="filters">
          <Link className={!channel ? "filter active" : "filter"} href={`/analytics?range=${range}${pillarQuery}`}>
            All channels
          </Link>
          {CHANNELS.map((item) => (
            <Link key={item} className={channel === item ? "filter active" : "filter"} href={`/analytics?channel=${item}&range=${range}${pillarQuery}`}>
              {item}
            </Link>
          ))}
        </div>
        <Link className={range === "all" ? "filter active" : "filter"} href={`/analytics?range=all${channel ? `&channel=${channel}` : ""}${pillarQuery}`}>
          All time
        </Link>
        <Link className={range === "90" ? "filter active" : "filter"} href={`/analytics?range=90${channel ? `&channel=${channel}` : ""}${pillarQuery}`}>
          Last 90 days
        </Link>
      </div>
      <section className="kpis">
        <Kpi label="Posted" value={formatNumber(model.totals.posts)} />
        <Kpi label="Impressions" value={formatNumber(model.totals.impressions)} />
        <Kpi label="Reach" value={formatNumber(model.totals.reach)} />
        <Kpi label="Reactions" value={formatNumber(model.totals.reactions)} />
        <Kpi label="Median eng. rate" value={formatPercent(model.medianRate)} />
      </section>
      <div className="goals">
        {model.channels.map((item) => (
          <article key={item.key} className="card kpi">
            <span>{item.key}</span>
            <strong>{item.posts ? formatNumber(item.impressions) : "—"}</strong>
            <p className="muted" style={{ margin: "4px 0 0" }}>
              {item.posts ? `${item.posts} posts · ${formatPercent(item.medianRate)} median` : item.key === "Instagram" || item.key === "Substack" ? "Manual channel. No API feed." : "No posts yet."}
            </p>
          </article>
        ))}
      </div>
      <div className="chart-grid">
        <article className="card chart-card">
          <h3>Impressions and reactions by month</h3>
          {model.trends.length ? <TrendChart data={model.trends} /> : <p className="muted">No dated posts in this filter.</p>}
        </article>
        <article className="card chart-card">
          <h3>By pillar</h3>
          <BreakdownChart rows={model.byPillar} colorByPillar />
        </article>
        <article className="card chart-card">
          <h3>By format</h3>
          <BreakdownChart rows={model.byFormat.slice(0, 8)} />
        </article>
        <article className="card chart-card">
          <h3>By media</h3>
          <BreakdownChart rows={model.byMedia} />
        </article>
        <article className="card chart-card">
          <h3>By weekday (ET)</h3>
          <BreakdownChart rows={model.byWeekday} />
        </article>
        <article className="card chart-card">
          <h3>By hour (ET)</h3>
          <BreakdownChart rows={model.byHour.filter((row) => row.posts > 0)} />
        </article>
      </div>
      <p className="note">
        {model.bestWeekday
          ? `Highest median engagement rate by weekday, among weekdays with at least 5 posts: ${model.bestWeekday.label} (${formatPercent(model.bestWeekday.medianRate)}, ${model.bestWeekday.posts} posts). `
          : "Not enough posts to rank weekdays. "}
        {model.bestHour
          ? `Best hour with at least 3 posts: ${model.bestHour.label} ET (${formatPercent(model.bestHour.medianRate)}, ${model.bestHour.posts} posts).`
          : "Not enough posts to rank hours."}
        {" "}Above median means a post&apos;s rate is higher than the median of posts that have one ({formatPercent(model.medianRate)}).
      </p>
      <div className="section-head">
        <h2>Top posts</h2>
      </div>
      <TopTable title="By impressions" posts={model.topByImpressions} />
      <TopTable title="By reactions" posts={model.topByReactions} />
      <TopTable title="By engagement rate" posts={model.topByRate} />
    </>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <article className="card kpi">
      <span>{label}</span>
      <strong>{value}</strong>
    </article>
  );
}

function TopTable({ title, posts }: { title: string; posts: { id: string; title: string; date: string | null; impressions: number | null; reach: number | null; reactions: number | null; comments: number | null; reposts: number | null; networkEngagementRate: number | null; pillar: string | null }[] }) {
  return (
    <section style={{ marginBottom: 16 }}>
      <h3>{title}</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Post</th>
              <th>Pillar</th>
              <th>Date</th>
              <th className="num">Impressions</th>
              <th className="num">Reach</th>
              <th className="num">Reactions</th>
              <th className="num">Comments</th>
              <th className="num">Rate</th>
            </tr>
          </thead>
          <tbody>
            {posts.map((post) => (
              <tr key={post.id}>
                <td className="title-cell">
                  <Link href={`/posts/${post.id}`}>{post.title}</Link>
                </td>
                <td>{post.pillar ?? "—"}</td>
                <td>{formatShortDate(isoToKey(post.date))}</td>
                <td className="num">{formatNumber(post.impressions)}</td>
                <td className="num">{formatNumber(post.reach)}</td>
                <td className="num">{formatNumber(post.reactions)}</td>
                <td className="num">{formatNumber(post.comments)}</td>
                <td className="num">{formatPercent(engagementRate(post).value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
