import Link from "next/link";
import { updateSettings } from "@/app/actions";
import { asFormAction } from "@/lib/form-action";
import { bufferOrganizationId, isBufferConfigured } from "@/lib/config";
import { getDb } from "@/lib/get-db";

export const metadata = { title: "Setup" };

export default async function SetupPage() {
  const db = await getDb();
  return (
    <>
      <header className="page-header">
        <div>
          <h1>Settings</h1>
          <p>Drafts and ideas only. Dates display in America/New_York.</p>
        </div>
      </header>
      <nav className="quiet-links">
        <Link href="/goals">Goals</Link>
        <Link href="/hooks">Hooks and formats</Link>
        <Link href="/sources">Source pieces</Link>
        <Link href="/import">Import</Link>
      </nav>
      <article className="card pad">
        <h2>Drafts only</h2>
        <p>
          Saving a post calls Buffer&apos;s <code>createPost</code> with <code>saveToDraft: true</code>. Buffer requires a scheduling mode even for drafts; their documented draft example uses <code>addToQueue</code> together with that flag, and they store the result as a draft. This app never sends a publish, share-now, or custom schedule, and it never sets a due date. Ideas use <code>createIdea</code>, which is not a post.
        </p>
        <p className="muted">Instagram and Substack are not sent to Buffer. Substack has no API, so Athletic &amp; Aware counts and those metrics are manual.</p>
      </article>
      <article className="card pad" style={{ marginTop: 12 }}>
        <h2>This environment</h2>
        <ul>
          <li>Dataset: {db.dataset === "sample" ? "Sample (fake, labeled)" : "Notion export"}</li>
          <li>Database: {process.env.DATABASE_URL ? "Postgres" : "Local JSON file (data/store.json)"}</li>
          <li>Buffer key: {isBufferConfigured() ? "Set" : "Not set"}</li>
          <li>Organization: {bufferOrganizationId()}</li>
          <li>Posts: {db.posts.length}</li>
        </ul>
      </article>
      <form action={asFormAction(updateSettings)} className="card pad" style={{ marginTop: 12 }}>
        <h2>Customize</h2>
        <label className="field">
          <span>Tagline</span>
          <textarea name="tagline" rows={3} defaultValue={db.settings.tagline} />
        </label>
        <label className="field" style={{ maxWidth: 200, marginTop: 10 }}>
          <span>Posts planned per week</span>
          <input name="weeklyPostTarget" type="number" min={1} defaultValue={db.settings.weeklyPostTarget} />
        </label>
        <button className="btn primary" type="submit" style={{ marginTop: 12 }}>
          Save
        </button>
      </form>
    </>
  );
}
