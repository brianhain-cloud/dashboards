import Link from "next/link";
import { BreakdownChart, TrendChart } from "@/components/charts";
import { getDb } from "@/lib/get-db";
import { buildAnalytics, engagementRate, formatNumber, formatPercent } from "@/lib/metrics";
import { formatShortDate, isoToKey } from "@/lib/time";
import { isChannel, isPillar } from "@/lib/types";

export const metadata = { title: "Analytics" };

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const pillar = isPillar(params.pillar) ? params.pillar : null;
  const channel = isChannel(params.channel) ? params.channel : null;
  const range = params.range === "7" || params.range === "30" || params.range === "90" ? params.range : "all";
  const now = new Date();
  const fromMs = params.from ? new Date(`${params.from}T00:00:00Z`).getTime() : null;
  const toMs = params.to ? new Date(`${params.to}T23:59:59Z`).getTime() : null;
  const presetMs = range === "all" ? null : now.getTime() - Number(range) * 86_400_000;
  const posts = db.posts.filter((post) => {
    if (pillar && post.pillar !== pillar) return false;
    if (channel && !post.channels.includes(channel)) return false;
    if (!post.date) return true;
    const time = new Date(post.date).getTime();
    if (fromMs != null && time < fromMs) return false;
    if (toMs != null && time > toMs) return false;
    if (fromMs == null && toMs == null && presetMs != null && time < presetMs) return false;
    return true;
  });
  const model = buildAnalytics(posts, db.formats);
  const queryBase = `${channel ? `&channel=${channel}` : ""}${pillar ? `&pillar=${pillar}` : ""}`;
  const engagements = model.totals.reactions + model.totals.comments + model.totals.reposts;
  const overallRate = model.totals.impressions > 0 ? (engagements / model.totals.impressions) * 100 : null;

  return (
    <>
      <p className="lede">
        {model.withImpressions} of {model.posts.length} published posts have impressions. Rate is (reactions + comments + reposts) ÷ impressions. Followers are not in the post metrics Buffer or Notion gave us.
      </p>
      <div className="toolbar">
        <div className="seg">
          {(["7", "30", "90", "all"] as const).map((item) => (
            <Link key={item} className={!params.from && !params.to && range === item ? "active" : ""} href={`/analytics?range=${item}${queryBase}`}>
              {item === "all" ? "All" : `${item}d`}
            </Link>
          ))}
        </div>
        <form className="toolbar" method="get" style={{ margin: 0 }}>
          {channel ? <input type="hidden" name="channel" value={channel} /> : null}
          {pillar ? <input type="hidden" name="pillar" value={pillar} /> : null}
          <input type="date" name="from" defaultValue={params.from ?? ""} aria-label="From" />
          <input type="date" name="to" defaultValue={params.to ?? ""} aria-label="To" />
          <button className="btn" type="submit">
            Apply
          </button>
        </form>
      </div>
      <section className="kpis">
        <Kpi label="Impressions" value={formatNumber(model.totals.impressions)} hint="Times shown" />
        <Kpi label="Engagements" value={formatNumber(engagements)} hint="Reactions, comments, reposts" />
        <Kpi label="Engagement rate" value={formatPercent(overallRate)} hint={`Median ${formatPercent(model.medianRate)}`} />
        <Kpi label="Followers" value="—" hint="Not in post metrics" />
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

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <article className="card kpi">
      <span>{label}</span>
      <strong>{value}</strong>
      {hint ? <p className="muted">{hint}</p> : null}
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
