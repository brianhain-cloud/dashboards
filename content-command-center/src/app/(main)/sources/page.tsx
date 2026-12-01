import Link from "next/link";
import { saveSource } from "@/app/actions";
import { asFormAction } from "@/lib/form-action";
import { Bar } from "@/components/bits";
import { getDb } from "@/lib/get-db";
import { formatShortDate } from "@/lib/time";
import { PILLARS, isPillar } from "@/lib/types";

export const metadata = { title: "Source pieces" };

export default async function SourcesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const pillar = isPillar(params.pillar) ? params.pillar : null;
  const pieces = db.sourcePieces
    .filter((piece) => !pillar || piece.pillar === pillar)
    .sort((a, b) => (b.published ?? "").localeCompare(a.published ?? ""));

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Source pieces</h1>
        <p>Essays, research, and talks the posts are cut from. The bar is linked posts against the repurpose target.</p>
      </header>
      <form action={asFormAction(saveSource)} className="card pad toolbar">
        <label className="field">
          <span>Title</span>
          <input name="title" required />
        </label>
        <label className="field">
          <span>Author</span>
          <input name="author" />
        </label>
        <label className="field">
          <span>Type</span>
          <input name="type" placeholder="A&A essay" />
        </label>
        <label className="field">
          <span>Pillar</span>
          <select name="pillar" defaultValue="">
            <option value="">—</option>
            {PILLARS.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Published</span>
          <input name="published" type="date" />
        </label>
        <label className="field">
          <span>URL</span>
          <input name="url" />
        </label>
        <label className="field" style={{ width: 90 }}>
          <span>Target</span>
          <input name="targetPosts" type="number" defaultValue={6} />
        </label>
        <button className="btn primary" type="submit">
          Add source
        </button>
      </form>
      <div className="list" style={{ marginTop: 14 }}>
        {pieces.map((piece) => {
          const linked = db.posts.filter((post) => post.sourcePieceIds.includes(piece.id));
          const target = piece.targetPosts ?? 0;
          const room = target > linked.length;
          return (
            <article key={piece.id} className="card source">
              <div className="goal-top">
                <div>
                  <h3>
                    {piece.url ? (
                      <a href={piece.url} target="_blank" rel="noreferrer">
                        {piece.title}
                      </a>
                    ) : (
                      piece.title
                    )}
                  </h3>
                  <p className="muted" style={{ margin: 0 }}>
                    {[piece.type, piece.author, piece.pillar, piece.published ? formatShortDate(piece.published) : null].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <strong>
                  {linked.length}/{target || "—"}
                </strong>
              </div>
              {target ? <Bar value={linked.length} max={target} hot={!room} /> : null}
              <div className="progress-label">
                <span>{room ? "Room to repurpose" : target ? "Target met" : "No target"}</span>
              </div>
              {piece.notes ? <p>{piece.notes}</p> : null}
              {linked.length ? (
                <ul>
                  {linked.map((post) => (
                    <li key={post.id}>
                      <Link href={`/posts/${post.id}`}>{post.title}</Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">No posts linked yet.</p>
              )}
              <details>
                <summary>Edit</summary>
                <form action={asFormAction(saveSource)} className="toolbar">
                  <input type="hidden" name="id" value={piece.id} />
                  <input type="hidden" name="title" value={piece.title} />
                  <input type="hidden" name="author" value={piece.author ?? ""} />
                  <input type="hidden" name="type" value={piece.type ?? ""} />
                  <input type="hidden" name="pillar" value={piece.pillar ?? ""} />
                  <label className="field">
                    <span>Published</span>
                    <input name="published" type="date" defaultValue={piece.published ?? ""} />
                  </label>
                  <label className="field">
                    <span>URL</span>
                    <input name="url" defaultValue={piece.url ?? ""} />
                  </label>
                  <label className="field" style={{ width: 90 }}>
                    <span>Target</span>
                    <input name="targetPosts" type="number" defaultValue={piece.targetPosts ?? ""} />
                  </label>
                  <label className="field" style={{ flex: 1 }}>
                    <span>Notes</span>
                    <input name="notes" defaultValue={piece.notes ?? ""} />
                  </label>
                  <button className="btn" type="submit">
                    Save
                  </button>
                </form>
              </details>
            </article>
          );
        })}
      </div>
    </>
  );
}
