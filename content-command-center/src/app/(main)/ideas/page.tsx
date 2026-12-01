import Link from "next/link";
import { Icon } from "@/components/icons";
import { MoveSelect } from "@/components/move-select";
import { IDEA_COLUMNS, ideaColumn } from "@/lib/board";
import { getDb } from "@/lib/get-db";
import { isChannel } from "@/lib/types";

export const metadata = { title: "Create" };

export default async function IdeasPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const channel = isChannel(params.channel) ? params.channel : null;
  const tab = params.tab === "templates" || params.tab === "feeds" ? params.tab : "ideas";
  const layout = params.layout === "gallery" ? "gallery" : "board";
  const ideas = db.posts.filter((post) => post.status === "Idea" && (!channel || post.channels.includes(channel) || post.channels.length === 0));
  const base = channel ? `channel=${channel}&` : "";

  return (
    <div>
      <header className="create-top">
        <div className="pub-title">
          <Icon name="create" size={18} />
          <h1>Create</h1>
        </div>
      </header>
      <div className="create-bar">
        <nav className="tabs">
          <Link href={`/ideas?${base}`} className={tab === "ideas" ? "on" : ""}>
            Ideas
          </Link>
          <Link href={`/ideas?${base}tab=templates`} className={tab === "templates" ? "on" : ""}>
            Templates
          </Link>
          <Link href={`/ideas?${base}tab=feeds`} className={tab === "feeds" ? "on" : ""}>
            Feeds
          </Link>
        </nav>
        {tab === "ideas" ? (
          <Link className="btn-outline" href={`/ideas?${base}idea=1`}>
            <Icon name="plus" size={14} /> New Idea
          </Link>
        ) : null}
      </div>
      {tab === "templates" ? (
        <div className="feed-empty" style={{ marginTop: 24 }}>
          <h2>Templates stay in the library</h2>
          <p>This tab is a placeholder. Formats and hooks are editable from the library.</p>
          <p>
            <Link className="btn-outline" href="/hooks">
              Open hooks and formats
            </Link>
          </p>
        </div>
      ) : tab === "feeds" ? (
        <div className="feed-empty" style={{ marginTop: 24 }}>
          <h2>Feeds aren’t connected</h2>
          <p>Idea capture stays on the Ideas board.</p>
        </div>
      ) : (
        <>
          <div className="view-toggle">
            <div className="segment">
              <Link href={`/ideas?${base}`} className={layout === "board" ? "on" : ""}>
                Board
              </Link>
              <Link href={`/ideas?${base}layout=gallery`} className={layout === "gallery" ? "on" : ""}>
                Gallery
              </Link>
            </div>
          </div>
          {layout === "gallery" ? (
            <div className="gallery">
              {ideas.map((idea) => (
                <article key={idea.id} className="idea-card">
                  <Link href={`/posts/${idea.id}`}>
                    <strong>{idea.title}</strong>
                    <p>{idea.body}</p>
                  </Link>
                  <MoveSelect id={idea.id} value={ideaColumn(idea)} />
                </article>
              ))}
            </div>
          ) : (
            <div className="board">
              {IDEA_COLUMNS.map((column) => {
                const cards = ideas.filter((idea) => ideaColumn(idea) === column.id);
                return (
                  <section key={column.id} className="board-col">
                    <h2>
                      {column.label} <span className="count">{cards.length}</span>
                      <Link href={`/ideas?${base}idea=1`} aria-label={`New idea in ${column.label}`}>
                        <Icon name="plus" size={14} />
                      </Link>
                    </h2>
                    {cards.map((idea) => (
                      <article key={idea.id} className="idea-card">
                        <Link href={`/posts/${idea.id}`}>
                          <strong>{idea.title}</strong>
                          <p>{idea.body}</p>
                        </Link>
                        <MoveSelect id={idea.id} value={ideaColumn(idea)} />
                      </article>
                    ))}
                    {cards.length === 0 ? (
                      <Link className="col-add" href={`/ideas?${base}idea=1`}>
                        + New Idea
                      </Link>
                    ) : null}
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
