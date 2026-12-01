import { importUpload } from "@/app/actions";
import { asFormAction } from "@/lib/form-action";

export const metadata = { title: "Import" };

export default function ImportPage() {
  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Import</h1>
        <p>Drop the Notion export files, or a CSV/JSON file of historical posts. Re-importing the Notion files updates matching rows and keeps scores you have entered.</p>
      </header>
      <form action={asFormAction(importUpload)} className="card pad">
        <label className="field">
          <span>Files</span>
          <input name="files" type="file" accept=".json,.csv,application/json,text/csv" multiple required />
        </label>
        <button className="btn primary" type="submit" style={{ marginTop: 12 }}>
          Import
        </button>
      </form>
      <h2>Notion export</h2>
      <p>Upload posts, hooks, formats, goals, and pillar_pieces JSON together or one at a time. The app recognizes them by their fields. <code>reach_impressions</code> is Impressions. <code>reach</code> stays its own column. <code>*_ids</code> join to <code>notion_id</code>.</p>
      <h2>Generic posts</h2>
      <p>CSV or JSON. One row per post. Dates should be UTC ISO-8601, or a YYYY-MM-DD calendar date. Lists can be separated with semicolons.</p>
      <pre className="schema">{`title,date,channel,pillar,format,hook,status,reach/impressions,reach,reactions,comments,reposts,url`}</pre>
      <p className="muted">
        Accepted header aliases: impressions, reach_impressions, reach/impressions. Status: Idea, Drafting, Scheduled, Posted, Follow-up. Channel: LinkedIn, X (or Twitter), Threads, Instagram, Substack. A row with the same URL, or the same title and day, updates the existing post instead of duplicating it. Blank metric cells do not erase numbers already stored.
      </p>
    </>
  );
}
