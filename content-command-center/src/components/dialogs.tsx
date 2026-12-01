"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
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

const LIMITS: Record<string, number> = { LinkedIn: 3000, X: 280, Threads: 500, Instagram: 2200, Substack: 10000 };

function Composer({ formats, bufferConfigured, onClose }: { formats: DialogFormat[]; bufferConfigured: boolean; onClose: () => void }) {
  const [state, action] = useActionState(draftAction, empty);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<string[]>(["LinkedIn"]);
  const [customize, setCustomize] = useState(false);
  const [mediaNote, setMediaNote] = useState(false);
  const tightest = picked.reduce((min, channel) => Math.min(min, LIMITS[channel] ?? 3000), 3000);
  return (
    <form action={action} className="composer-form">
      <header>
        <h2 id="dialog-title">New post</h2>
        <button className="icon-btn" type="button" onClick={onClose} aria-label="Close">
          ×
        </button>
      </header>
      <div className="body">
        <div className="channel-picker">
          {CHANNELS.map((channel) => (
            <label key={channel} className={picked.includes(channel) ? "on" : ""}>
              <input
                type="checkbox"
                name="channels"
                value={channel}
                checked={picked.includes(channel)}
                onChange={(event) => {
                  setPicked((current) => (event.target.checked ? [...current, channel] : current.filter((item) => item !== channel)));
                }}
              />
              {channel}
            </label>
          ))}
        </div>
        <textarea className="composer" name="text" placeholder="What do you want to share?" autoFocus required value={text} onChange={(event) => setText(event.target.value)} />
        <div className="composer-meta">
          <span className={text.length > tightest ? "form-error" : "muted"}>
            {text.length}/{tightest}
          </span>
          {picked.map((channel) => (
            <span key={channel} className="muted">
              {channel} {text.length}/{LIMITS[channel]}
            </span>
          ))}
        </div>
        <div className="composer-tools">
          <button type="button" className="btn" onClick={() => setMediaNote(true)}>
            Attach media
          </button>
          <label className="checkline">
            <input type="checkbox" checked={customize} onChange={(event) => setCustomize(event.target.checked)} />
            Customize per network
          </label>
        </div>
        {mediaNote ? <p className="muted">Media stays out of Buffer from this app. The draft text is what gets saved.</p> : null}
        {customize ? (
          <p className="muted">One draft is saved for each selected channel, using this text. Scheduling stays off.</p>
        ) : null}
        <div className="split">
          <Select name="pillar" label="Tag" options={["", ...PILLARS]} />
          <Select name="mediaFormat" label="Media" options={["", "Text", "Image", "Photo set", "Carousel"]} />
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
        <p className="muted" style={{ margin: 0 }}>
          {bufferConfigured
            ? "Save as draft only. LinkedIn, X, and Threads are created in Buffer as drafts. Nothing is queued or published."
            : "BUFFER_API_KEY is not set, so this stays a local draft. Nothing is sent to Buffer."}
        </p>
        {state.message ? <p className={state.ok ? "form-ok" : "form-error"}>{state.message}</p> : null}
      </div>
      <footer>
        <span className="b-disabled">Add to queue</span>
        <span className="b-disabled">Share now</span>
        <Submit label="Save as draft" />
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
