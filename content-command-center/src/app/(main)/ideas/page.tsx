import Link from "next/link";
import { scoreIdea } from "@/app/actions";
import { ChannelFace, PillarChip, StatusChip } from "@/components/bits";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/post-row";
import { asFormAction } from "@/lib/form-action";
import { getDb } from "@/lib/get-db";
import { ideaScore, isStale, scoreLabel } from "@/lib/metrics";
import { formatShortDate, isoToKey } from "@/lib/time";
import { isChannel, isPillar } from "@/lib/types";

export const metadata = { title: "Ideas" };

export default async function IdeasPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const now = new Date();
  const pillar = isPillar(params.pillar) ? params.pillar : null;
  const channel = isChannel(params.channel) ? params.channel : null;
  const q = (params.q ?? "").trim().toLowerCase();
  const avatars = Object.fromEntries(db.channels.map((item) => [item.key, item.avatarUrl]));
  const ideas = db.posts
    .filter((post) => post.status === "Idea")
    .filter((post) => !pillar || post.pillar === pillar)
    .filter((post) => !channel || post.channels.includes(channel))
    .filter((post) => !q || post.title.toLowerCase().includes(q) || (post.hook ?? "").toLowerCase().includes(q))
    .sort((a, b) => (ideaScore(b) ?? -1) - (ideaScore(a) ?? -1) || (a.date ?? "9999").localeCompare(b.date ?? "9999"));

  return (
    <div className="panels">
      <PageHeader
        title="Ideas"
        subtitle="Score is impact times ease, each from 1 to 5. Empty scores were not in the export."
        action={{ href: channel ? `/?idea=1&channel=${channel}` : "/?idea=1", label: "New idea" }}
      />
      <form className="toolbar" method="get">
        {pillar ? <input type="hidden" name="pillar" value={pillar} /> : null}
        {channel ? <input type="hidden" name="channel" value={channel} /> : null}
        <input name="q" defaultValue={params.q ?? ""} placeholder="Search ideas" type="search" />
        <button className="btn" type="submit">
          Search
        </button>
      </form>
      {ideas.length === 0 ? (
        <div className="panel">
          <EmptyState title="No ideas in this view" body="Capture one from New idea. It stays in the bank until you turn it into a draft." />
        </div>
      ) : (
        <div className="panel list">
          {ideas.map((idea) => {
            const score = ideaScore(idea);
            const format = db.formats.find((item) => item.id === idea.formatId);
            const channelKey = idea.channels[0];
            return (
              <article key={idea.id} className="card pad" style={{ display: "grid", gridTemplateColumns: "36px minmax(0, 1fr) auto", gap: 14, alignItems: "center" }}>
                {channelKey ? <ChannelFace channel={channelKey} avatarUrl={avatars[channelKey]} /> : <span className="avatar" />}
                <div>
                  <Link href={`/posts/${idea.id}`} className="post-title">
                    {idea.title}
                  </Link>
                  {idea.hook ? <div className="post-preview">{idea.hook}</div> : null}
                  <div className="post-meta">
                    <StatusChip status={idea.status} />
                    <PillarChip pillar={idea.pillar} />
                    <span className="chip">{format?.name ?? idea.mediaFormat ?? "No format"}</span>
                    <time>{formatShortDate(isoToKey(idea.date))}</time>
                    {isStale(idea, now) ? <span className="chip">Stale</span> : null}
                  </div>
                </div>
                <form action={asFormAction(scoreIdea)} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                  <input type="hidden" name="id" value={idea.id} />
                  <select name="impact" defaultValue={idea.impact ?? ""} aria-label="Impact" style={{ width: 64 }}>
                    <option value="">—</option>
                    {["1", "2", "3", "4", "5"].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                  <select name="ease" defaultValue={idea.ease ?? ""} aria-label="Ease" style={{ width: 64 }}>
                    <option value="">—</option>
                    {["1", "2", "3", "4", "5"].map((value) => (
                      <option key={value}>{value}</option>
                    ))}
                  </select>
                  <button className="btn" type="submit">
                    Save
                  </button>
                  <strong>{score ?? "—"}</strong>
                  <span className="muted">{scoreLabel(score)}</span>
                </form>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
