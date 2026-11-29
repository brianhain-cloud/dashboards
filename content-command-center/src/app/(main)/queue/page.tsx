import Link from "next/link";
import { ChannelFaces } from "@/components/bits";
import { getDb } from "@/lib/get-db";
import { engagementRate, formatNumber, formatPercent } from "@/lib/metrics";
import { formatShortDate, isoToKey } from "@/lib/time";
import { CHANNELS, isChannel, isPillar, isStatus } from "@/lib/types";

export const metadata = { title: "Queue" };

export default async function QueuePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const pillar = isPillar(params.pillar) ? params.pillar : null;
  const channel = isChannel(params.channel) ? params.channel : null;
  const status = isStatus(params.status) ? params.status : null;
  const q = (params.q ?? "").trim().toLowerCase();
  const avatars = Object.fromEntries(db.channels.map((item) => [item.key, item.avatarUrl]));
  const rows = db.posts
    .filter((post) => !pillar || post.pillar === pillar)
    .filter((post) => !channel || post.channels.includes(channel))
    .filter((post) => !status || post.status === status)
    .filter((post) => !q || post.title.toLowerCase().includes(q) || (post.hook ?? "").toLowerCase().includes(q))
    .sort((a, b) => (b.date ?? "0000").localeCompare(a.date ?? "0000"));

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Queue</h1>
        <p>Planned and posted work in one list. Scheduled rows are records of a plan, not a Buffer publish.</p>
      </header>
      <form className="toolbar" method="get">
        {pillar ? <input type="hidden" name="pillar" value={pillar} /> : null}
        <input name="q" defaultValue={params.q ?? ""} placeholder="Search titles and hooks" />
        <select name="channel" defaultValue={channel ?? ""}>
          <option value="">All channels</option>
          {CHANNELS.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <select name="status" defaultValue={status ?? ""}>
          <option value="">All statuses</option>
          <option>Idea</option>
          <option>Drafting</option>
          <option>Scheduled</option>
          <option>Posted</option>
          <option>Follow-up</option>
        </select>
        <button className="btn" type="submit">
          Filter
        </button>
      </form>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Channel</th>
              <th>Title</th>
              <th>Status</th>
              <th>Pillar</th>
              <th>Date</th>
              <th className="num">Impressions</th>
              <th className="num">Reactions</th>
              <th className="num">Eng. rate</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((post) => (
              <tr key={post.id}>
                <td>
                  <ChannelFaces channels={post.channels} avatars={avatars} />
                </td>
                <td className="title-cell">
                  <Link href={`/posts/${post.id}`}>{post.title}</Link>
                </td>
                <td>{post.status}</td>
                <td>{post.pillar ?? "—"}</td>
                <td>{formatShortDate(isoToKey(post.date))}</td>
                <td className="num">{formatNumber(post.impressions)}</td>
                <td className="num">{formatNumber(post.reactions)}</td>
                <td className="num">{formatPercent(engagementRate(post).value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">{rows.length} rows</p>
    </>
  );
}
