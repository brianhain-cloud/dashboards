import Link from "next/link";
import { saveFormat, saveHook } from "@/app/actions";
import { asFormAction } from "@/lib/form-action";
import { getDb } from "@/lib/get-db";
import { PILLARS } from "@/lib/types";

export const metadata = { title: "Hooks & formats" };

export default async function HooksPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const q = (params.q ?? "").trim().toLowerCase();
  const type = params.type ?? "";
  const types = [...new Set(db.hooks.map((hook) => hook.hookType).filter((value): value is string => !!value))].sort();
  const hooks = db.hooks.filter((hook) => {
    if (type && hook.hookType !== type) return false;
    if (!q) return true;
    return hook.text.toLowerCase().includes(q) || (hook.pattern ?? "").toLowerCase().includes(q);
  });

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Hooks & formats</h1>
        <p>The library he writes from, plus the ten post shapes. Patterns are the reusable brackets.</p>
      </header>
      <h2>Formats</h2>
      <div className="goals">
        {db.formats.map((format) => {
          const count = db.posts.filter((post) => post.formatId === format.id).length;
          return (
            <article key={format.id} className="card format-card">
              <h3>{format.name}</h3>
              <p>{format.description}</p>
              <div className="chips">
                {format.bestFor.map((pillar) => (
                  <span key={pillar} className={`mini ${pillar.toLowerCase()}`}>
                    {pillar}
                  </span>
                ))}
              </div>
              <p className="muted">{count} linked posts</p>
            </article>
          );
        })}
      </div>
      <form action={asFormAction(saveFormat)} className="card pad toolbar">
        <label className="field">
          <span>New format</span>
          <input name="name" required />
        </label>
        <label className="field" style={{ flex: 1 }}>
          <span>Description</span>
          <input name="description" />
        </label>
        <div className="channel-picker">
          {PILLARS.map((pillar) => (
            <label key={pillar}>
              <input type="checkbox" name="bestFor" value={pillar} />
              {pillar}
            </label>
          ))}
        </div>
        <button className="btn" type="submit">
          Add format
        </button>
      </form>

      <div className="section-head">
        <h2>Hooks</h2>
      </div>
      {db.hooks.some((hook) => hook.pattern) ? (
        <div className="list" style={{ marginBottom: 12 }}>
          {db.hooks
            .filter((hook) => hook.pattern)
            .map((hook) => (
              <article key={hook.id} className="card hook-card">
                <h3>Pattern</h3>
                <p className="mono">{hook.pattern}</p>
                <p className="muted">{hook.text}</p>
              </article>
            ))}
        </div>
      ) : null}
      <form className="toolbar" method="get">
        <input name="q" defaultValue={params.q ?? ""} placeholder="Search hooks" />
        <select name="type" defaultValue={type}>
          <option value="">All types</option>
          {types.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <button className="btn" type="submit">
          Filter
        </button>
      </form>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Hook</th>
              <th>Type</th>
              <th>Posts</th>
            </tr>
          </thead>
          <tbody>
            {hooks.map((hook) => {
              const count = db.posts.filter((post) => post.hookId === hook.id).length;
              return (
                <tr key={hook.id}>
                  <td>
                    {hook.text}
                    {hook.notes ? <div className="muted">{hook.notes}</div> : null}
                  </td>
                  <td>{hook.hookType ?? "—"}</td>
                  <td>{count ? <Link href={`/queue?q=${encodeURIComponent(hook.text.slice(0, 40))}`}>{count}</Link> : "0"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <form action={asFormAction(saveHook)} className="card pad toolbar" style={{ marginTop: 12 }}>
        <label className="field" style={{ flex: 1 }}>
          <span>New hook</span>
          <input name="text" required />
        </label>
        <label className="field">
          <span>Type</span>
          <input name="hookType" placeholder="story, contrarian…" />
        </label>
        <label className="field">
          <span>Pattern</span>
          <input name="pattern" placeholder="Optional bracket" />
        </label>
        <button className="btn" type="submit">
          Add hook
        </button>
      </form>
    </>
  );
}
