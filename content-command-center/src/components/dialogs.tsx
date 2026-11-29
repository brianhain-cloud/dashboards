"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActionState, useEffect } from "react";
import { createIdea, logMetrics, saveDraft, type ActionResult } from "@/app/actions";
import { CHANNELS, PILLARS } from "@/lib/types";

export interface DialogFormat {
  id: string;
  name: string;
}
export interface DialogPost {
  id: string;
  title: string;
  status: string;
}

const empty: ActionResult = { ok: true, message: "" };

async function draftAction(_prev: ActionResult, formData: FormData) {
  return saveDraft(formData);
}
async function ideaAction(_prev: ActionResult, formData: FormData) {
  return createIdea(formData);
}
async function metricsAction(_prev: ActionResult, formData: FormData) {
  return logMetrics(formData);
}

export function Dialogs({
  bufferConfigured,
  formats,
  posts,
}: {
  bufferConfigured: boolean;
  formats: DialogFormat[];
  posts: DialogPost[];
}) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const mode = params.get("compose") ? "compose" : params.get("idea") ? "idea" : params.get("metrics") ? "metrics" : null;

  function close() {
    const next = new URLSearchParams(params.toString());
    next.delete("compose");
    next.delete("idea");
    next.delete("metrics");
    const query = next.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  }

  useEffect(() => {
    if (!mode) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      const next = new URLSearchParams(params.toString());
      next.delete("compose");
      next.delete("idea");
      next.delete("metrics");
      const query = next.toString();
      router.push(query ? `${pathname}?${query}` : pathname);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, params, pathname, router]);

  if (!mode) return null;
  return (
    <div className="modal-back" onClick={close} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title" onClick={(event) => event.stopPropagation()}>
        {mode === "compose" ? <Composer formats={formats} bufferConfigured={bufferConfigured} onClose={close} /> : null}
        {mode === "idea" ? <IdeaForm formats={formats} bufferConfigured={bufferConfigured} onClose={close} /> : null}
        {mode === "metrics" ? <MetricsForm posts={posts} onClose={close} /> : null}
      </div>
    </div>
  );
}

function Composer({ formats, bufferConfigured, onClose }: { formats: DialogFormat[]; bufferConfigured: boolean; onClose: () => void }) {
  const [state, action] = useActionState(draftAction, empty);
  return (
    <form action={action}>
      <header>
        <h2 id="dialog-title">Draft a post</h2>
        <button className="icon-btn" type="button" onClick={onClose} aria-label="Close">
          ×
        </button>
      </header>
      <div className="body">
        <ChannelPicker />
        <input className="composer" name="title" placeholder="Title, optional" aria-label="Title" style={{ minHeight: 0, fontWeight: 700 }} />
        <textarea className="composer" name="text" placeholder="What do you want to share?" autoFocus required />
        <div className="split">
          <Select name="pillar" label="Pillar" options={["", ...PILLARS]} />
          <Select name="mediaFormat" label="Media" options={["", "Text", "Image", "Photo set", "Carousel", "Article", "Link share", "Video"]} />
          <label className="field">
            <span>Format</span>
            <select name="formatId" defaultValue="">
              <option value="">None</option>
              {formats.map((format) => (
                <option key={format.id} value={format.id}>
                  {format.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="field">
          <span>Hook</span>
          <input name="hook" placeholder="Opening line" />
        </label>
        <p className="muted" style={{ margin: 0 }}>
          {bufferConfigured
            ? "LinkedIn, X, and Threads are saved in Buffer as drafts. This app cannot queue, schedule, or publish."
            : "BUFFER_API_KEY is not set. This saves a local draft only. Nothing is sent to Buffer."}{" "}
          Instagram and Substack stay in this app.
        </p>
        {state.message ? <p className={state.ok ? "form-ok" : "form-error"}>{state.message}</p> : null}
      </div>
      <footer>
        <span className="muted">Drafts only</span>
        <Submit label="Save draft" />
      </footer>
    </form>
  );
}

function IdeaForm({ formats, bufferConfigured, onClose }: { formats: DialogFormat[]; bufferConfigured: boolean; onClose: () => void }) {
  const [state, action] = useActionState(ideaAction, empty);
  return (
    <form action={action}>
      <header>
        <h2 id="dialog-title">New idea</h2>
        <button className="icon-btn" type="button" onClick={onClose} aria-label="Close">
          ×
        </button>
      </header>
      <div className="body">
        <label className="field">
          <span>Title</span>
          <input name="title" autoFocus placeholder="Drop it in the idea bank" />
        </label>
        <label className="field">
          <span>Notes</span>
          <textarea name="body" rows={4} placeholder="The angle, the proof, the ask" />
        </label>
        <div className="split">
          <Select name="pillar" label="Pillar" options={["", ...PILLARS]} />
          <Select name="impact" label="Impact (1–5)" options={["", "1", "2", "3", "4", "5"]} />
          <Select name="ease" label="Ease (1–5)" options={["", "1", "2", "3", "4", "5"]} />
        </div>
        <div className="split">
          <Select name="mediaFormat" label="Media" options={["", "Text", "Image", "Photo set", "Carousel", "Article", "Link share", "Video"]} />
          <label className="field">
            <span>Format</span>
            <select name="formatId" defaultValue="">
              <option value="">None</option>
              {formats.map((format) => (
                <option key={format.id} value={format.id}>
                  {format.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Hook</span>
            <input name="hook" />
          </label>
        </div>
        <div className="split">
          <label className="field">
            <span>Date (ET)</span>
            <input type="date" name="date" />
          </label>
          <label className="field">
            <span>Time (ET)</span>
            <input type="time" name="time" defaultValue="09:00" />
          </label>
        </div>
        <ChannelPicker />
        <label className="checkline">
          <input type="checkbox" name="bufferIdea" disabled={!bufferConfigured} />
          <span>
            Also save as a Buffer idea.
            {bufferConfigured ? " Ideas are not scheduled." : " Add BUFFER_API_KEY to enable this."}
          </span>
        </label>
        {state.message ? <p className={state.ok ? "form-ok" : "form-error"}>{state.message}</p> : null}
      </div>
      <footer>
        <span className="muted">Score is impact × ease</span>
        <Submit label="Save idea" />
      </footer>
    </form>
  );
}

function MetricsForm({ posts, onClose }: { posts: DialogPost[]; onClose: () => void }) {
  const [state, action] = useActionState(metricsAction, empty);
  const posted = posts.filter((post) => post.status === "Posted" || post.status === "Follow-up");
  return (
    <form action={action}>
      <header>
        <h2 id="dialog-title">Log metrics</h2>
        <button className="icon-btn" type="button" onClick={onClose} aria-label="Close">
          ×
        </button>
      </header>
      <div className="body">
        <label className="field">
          <span>Existing post</span>
          <select name="postId" defaultValue="">
            <option value="">New manual post (Instagram, Substack, or a gap)</option>
            {posted.slice(0, 200).map((post) => (
              <option key={post.id} value={post.id}>
                {post.title}
              </option>
            ))}
          </select>
        </label>
        <p className="muted" style={{ margin: 0 }}>
          Leave the post blank to create one. Impressions and reach are separate. Substack has no API, so issue and post numbers are entered here.
        </p>
        <label className="field">
          <span>Title for a new post</span>
          <input name="title" />
        </label>
        <ChannelPicker />
        <div className="split">
          <label className="field">
            <span>Date (ET)</span>
            <input type="date" name="date" />
          </label>
          <Select name="pillar" label="Pillar" options={["", ...PILLARS]} />
          <Select name="mediaFormat" label="Media" options={["", "Text", "Image", "Photo set", "Carousel", "Article", "Link share", "Video"]} />
        </div>
        <div className="split">
          <Num name="impressions" label="Impressions" />
          <Num name="reach" label="Reach" />
          <Num name="reactions" label="Reactions" />
        </div>
        <div className="split">
          <Num name="comments" label="Comments" />
          <Num name="reposts" label="Reposts" />
          <label className="field">
            <span>URL</span>
            <input name="url" placeholder="https://" />
          </label>
        </div>
        {state.message ? <p className={state.ok ? "form-ok" : "form-error"}>{state.message}</p> : null}
      </div>
      <footer>
        <span className="muted">Does not publish anything</span>
        <Submit label="Save metrics" />
      </footer>
    </form>
  );
}

function ChannelPicker() {
  return (
    <div className="channel-picker">
      {CHANNELS.map((channel) => (
        <label key={channel}>
          <input type="checkbox" name="channels" value={channel} defaultChecked={channel === "LinkedIn"} />
          {channel}
        </label>
      ))}
    </div>
  );
}

function Select({ name, label, options }: { name: string; label: string; options: readonly string[] }) {
  return (
    <label className="field">
      <span>{label}</span>
      <select name={name} defaultValue="">
        {options.map((option) => (
          <option key={option || "none"} value={option}>
            {option || "—"}
          </option>
        ))}
      </select>
    </label>
  );
}

function Num({ name, label }: { name: string; label: string }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input name={name} inputMode="numeric" />
    </label>
  );
}

function Submit({ label }: { label: string }) {
  return (
    <button className="btn primary" type="submit">
      {label}
    </button>
  );
}
