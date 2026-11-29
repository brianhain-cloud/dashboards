import Link from "next/link";
import { scoreIdea } from "@/app/actions";
import { asFormAction } from "@/lib/form-action";
import { getDb } from "@/lib/get-db";
import { ideaScore, isStale, scoreLabel } from "@/lib/metrics";
import { formatShortDate, isoToKey } from "@/lib/time";
import { PILLARS, isPillar } from "@/lib/types";

export const metadata = { title: "Ideas" };

export default async function IdeasPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const now = new Date();
  const pillar = isPillar(params.pillar) ? params.pillar : null;
  const q = (params.q ?? "").trim().toLowerCase();
  const ideas = db.posts
    .filter((post) => post.status === "Idea")
    .filter((post) => !pillar || post.pillar === pillar)
    .filter((post) => !q || post.title.toLowerCase().includes(q) || (post.hook ?? "").toLowerCase().includes(q))
    .sort((a, b) => (ideaScore(b) ?? -1) - (ideaScore(a) ?? -1) || (a.date ?? "9999").localeCompare(b.date ?? "9999"));

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Ideas</h1>
        <p>Score is impact × ease, both 1 to 5. Notion didn&apos;t export those scores, so they start empty.</p>
      </header>
      <form className="toolbar" method="get">
        {pillar ? <input type="hidden" name="pillar" value={pillar} /> : null}
        <input name="q" defaultValue={params.q ?? ""} placeholder="Search ideas" />
        <Link className="btn primary" href={pillar ? `/?idea=1&pillar=${pillar}` : "/?idea=1"}>
          New idea
        </Link>
      </form>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Idea</th>
              <th>Pillar</th>
              <th>Format</th>
              <th>Hook</th>
              <th>Impact</th>
              <th>Ease</th>
              <th>Score</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {ideas.map((idea) => {
              const score = ideaScore(idea);
              const format = db.formats.find((item) => item.id === idea.formatId);
              return (
                <tr key={idea.id}>
                  <td className="title-cell">
                    <Link href={`/posts/${idea.id}`}>{idea.title}</Link>
                    {isStale(idea, now) ? <div className="muted">Stale · untouched 14+ days</div> : null}
                  </td>
                  <td>{idea.pillar ?? "—"}</td>
                  <td>{format?.name ?? idea.mediaFormat ?? "—"}</td>
                  <td>{idea.hook ?? "—"}</td>
                  <td colSpan={3}>
                    <form action={asFormAction(scoreIdea)} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <input type="hidden" name="id" value={idea.id} />
                      <select name="impact" defaultValue={idea.impact ?? ""} aria-label="Impact">
                        <option value="">—</option>
                        {["1", "2", "3", "4", "5"].map((value) => (
                          <option key={value}>{value}</option>
                        ))}
                      </select>
                      <select name="ease" defaultValue={idea.ease ?? ""} aria-label="Ease">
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
                  </td>
                  <td>{formatShortDate(isoToKey(idea.date))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="muted">
        {ideas.length} ideas. Pillars: {PILLARS.join(", ")}.
      </p>
    </>
  );
}
