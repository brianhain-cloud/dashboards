import Link from "next/link";
import { moveIdea } from "@/app/actions";
import { PageHeader } from "@/components/page-header";
import { asFormAction } from "@/lib/form-action";
import { IDEA_COLUMNS, ideaColumn } from "@/lib/board";
import { getDb } from "@/lib/get-db";
import { isChannel } from "@/lib/types";

export const metadata = { title: "Create" };

export default async function IdeasPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const channel = isChannel(params.channel) ? params.channel : null;
  const ideas = db.posts.filter((post) => post.status === "Idea" && (!channel || post.channels.includes(channel) || post.channels.length === 0));

  return (
    <div className="panels">
      <PageHeader
        title="Create"
        subtitle="Ideas are not tied to a channel. Save an idea here, then turn it into a draft when you are ready."
        action={{ href: `/?idea=1${channel ? `&channel=${channel}` : ""}`, label: "New idea" }}
      />
      <div className="board">
        {IDEA_COLUMNS.map((column) => {
          const cards = ideas.filter((idea) => ideaColumn(idea) === column.id);
          return (
            <section key={column.id} className="board-col">
              <h2>
                {column.label}
                <span>{cards.length}</span>
              </h2>
              {cards.map((idea) => (
                <article key={idea.id} className="idea-card">
                  <Link href={`/posts/${idea.id}`}>{idea.title}</Link>
                  {idea.pillar ? <p>{idea.pillar}</p> : null}
                  <form action={asFormAction(moveIdea)}>
                    <input type="hidden" name="id" value={idea.id} />
                    <select name="column" defaultValue={column.id} aria-label="Move idea">
                      {IDEA_COLUMNS.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <button type="submit">Move</button>
                  </form>
                </article>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
