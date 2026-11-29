import Link from "next/link";
import { notFound } from "next/navigation";
import { deletePost, updatePost } from "@/app/actions";
import { asFormAction } from "@/lib/form-action";
import { ChannelFaces } from "@/components/bits";
import { getDb } from "@/lib/get-db";
import { aboveMedian, engagementRate, formatPercent, ideaScore, isRepurposeReady, isStale, median, scoreLabel } from "@/lib/metrics";
import { formatDateTimeEt, isoToEtInput } from "@/lib/time";
import { CHANNELS, PILLARS, POST_STATUSES } from "@/lib/types";

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getDb();
  const post = db.posts.find((item) => item.id === id);
  if (!post) notFound();
  const when = isoToEtInput(post.date);
  const rates = db.posts.map((item) => engagementRate(item).value).filter((value): value is number => value != null);
  const rate = engagementRate(post);
  const signal = aboveMedian(post, median(rates));
  const score = ideaScore(post);
  const avatars = Object.fromEntries(db.channels.map((item) => [item.key, item.avatarUrl]));
  const shortened = post.body.includes("(full text in page)");
  const sources = db.sourcePieces.filter((piece) => post.sourcePieceIds.includes(piece.id));

  return (
    <>
      <p className="muted">
        <Link href="/queue">Queue</Link> · {post.source ?? "Local"}
        {post.sample ? " · Sample" : ""}
      </p>
      <div className="detail">
        <article className="card pad">
          <div className="chips" style={{ marginBottom: 8 }}>
            <ChannelFaces channels={post.channels} avatars={avatars} />
            <span className="chip">{post.status}</span>
            {post.pillar ? <span className={`mini ${post.pillar.toLowerCase()}`}>{post.pillar}</span> : null}
            {post.mediaFormat ? <span className="chip">{post.mediaFormat}</span> : null}
          </div>
          <h1 className="page-title">{post.title}</h1>
          <p className="muted">{formatDateTimeEt(post.date)}</p>
          {post.hook ? <p className="hook-line">Hook: {post.hook}</p> : null}
          {post.body ? <div className="prose">{post.body}</div> : <p className="muted">No body stored.</p>}
          {shortened ? <p className="note">Notion stored a shortened draft_text. The rest lived in the page body and was not in the export.</p> : null}
          {post.firstComment ? (
            <p>
              <strong>First comment. </strong>
              {post.firstComment}
            </p>
          ) : null}
          {post.url ? (
            <p>
              <a href={post.url}>{post.url}</a>
            </p>
          ) : null}
          {post.bufferPostId ? <p className="muted">Buffer post {post.bufferPostId}</p> : null}
          {sources.length ? (
            <p>
              Source:{" "}
              {sources.map((piece) => (
                <Link key={piece.id} href="/sources">
                  {piece.title}
                </Link>
              ))}
            </p>
          ) : null}
        </article>
        <aside className="list">
          <article className="card pad">
            <h2 style={{ marginTop: 0 }}>Signals</h2>
            <p>Engagement rate: {formatPercent(rate.value)} {rate.source === "buffer" ? "(Buffer)" : rate.source === "computed" ? "(computed)" : ""}</p>
            <p>Above median: {signal == null ? "—" : signal ? "Yes" : "No"}</p>
            <p>Score: {score ?? "—"} {scoreLabel(score) ?? ""}</p>
            <p>{isStale(post, new Date()) ? "Stale — untouched 14+ days." : "Not stale."}</p>
            <p>{isRepurposeReady(post, new Date()) ? "Repurpose ready — posted 30+ days ago and not marked repurposed." : "Not flagged for repurpose."}</p>
            <p className="muted">
              Impressions {post.impressions ?? "—"} · Reach {post.reach ?? "—"} · Reactions {post.reactions ?? "—"} · Comments {post.comments ?? "—"} · Reposts {post.reposts ?? "—"}
            </p>
          </article>
          <form action={asFormAction(updatePost)} className="card pad list">
            <input type="hidden" name="id" value={post.id} />
            <label className="field">
              <span>Title</span>
              <input name="title" defaultValue={post.title} />
            </label>
            <label className="field">
              <span>Body</span>
              <textarea name="body" rows={8} defaultValue={post.body} />
            </label>
            <label className="field">
              <span>Status</span>
              <select name="status" defaultValue={post.status}>
                {POST_STATUSES.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Pillar</span>
              <select name="pillar" defaultValue={post.pillar ?? ""}>
                <option value="">—</option>
                {PILLARS.map((pillar) => (
                  <option key={pillar}>{pillar}</option>
                ))}
              </select>
            </label>
            <div className="channel-picker">
              {CHANNELS.map((channel) => (
                <label key={channel}>
                  <input type="checkbox" name="channels" value={channel} defaultChecked={post.channels.includes(channel)} />
                  {channel}
                </label>
              ))}
            </div>
            <label className="field">
              <span>Media</span>
              <input name="mediaFormat" defaultValue={post.mediaFormat ?? ""} />
            </label>
            <label className="field">
              <span>Format</span>
              <select name="formatId" defaultValue={post.formatId ?? ""}>
                <option value="">None</option>
                {db.formats.map((format) => (
                  <option key={format.id} value={format.id}>
                    {format.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Hook</span>
              <input name="hook" defaultValue={post.hook ?? ""} />
            </label>
            <div className="split">
              <label className="field">
                <span>Impact</span>
                <select name="impact" defaultValue={post.impact ?? ""}>
                  <option value="">—</option>
                  {["1", "2", "3", "4", "5"].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Ease</span>
                <select name="ease" defaultValue={post.ease ?? ""}>
                  <option value="">—</option>
                  {["1", "2", "3", "4", "5"].map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="split">
              <label className="field">
                <span>Date (ET)</span>
                <input type="date" name="date" defaultValue={when.date} />
              </label>
              <label className="field">
                <span>Time (ET)</span>
                <input type="time" name="time" defaultValue={when.time || "09:00"} />
              </label>
            </div>
            <label className="checkline">
              <input type="checkbox" name="clearDate" /> Clear the date
            </label>
            <div className="split">
              <label className="field">
                <span>Impressions</span>
                <input name="impressions" defaultValue={post.impressions ?? ""} />
              </label>
              <label className="field">
                <span>Reach</span>
                <input name="reach" defaultValue={post.reach ?? ""} />
              </label>
              <label className="field">
                <span>Reactions</span>
                <input name="reactions" defaultValue={post.reactions ?? ""} />
              </label>
            </div>
            <div className="split">
              <label className="field">
                <span>Comments</span>
                <input name="comments" defaultValue={post.comments ?? ""} />
              </label>
              <label className="field">
                <span>Reposts</span>
                <input name="reposts" defaultValue={post.reposts ?? ""} />
              </label>
              <label className="field">
                <span>URL</span>
                <input name="url" defaultValue={post.url ?? ""} />
              </label>
            </div>
            <label className="field">
              <span>Notes</span>
              <textarea name="notes" rows={3} defaultValue={post.notes ?? ""} />
            </label>
            <label className="checkline">
              <input type="checkbox" name="repurposed" defaultChecked={post.repurposed} /> Mark repurposed
            </label>
            <button className="btn primary" type="submit">
              Save
            </button>
          </form>
          <form action={asFormAction(deletePost)}>
            <input type="hidden" name="id" value={post.id} />
            <button className="btn" type="submit">
              Remove from this app
            </button>
            <p className="muted">This does not delete a Buffer draft.</p>
          </form>
        </aside>
      </div>
    </>
  );
}
