"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { createIdea, logMetrics, saveDraft, type ActionResult } from "@/app/actions";
import { NetworkAvatar } from "./bits";
import { Icon } from "./icons";
import { CHANNELS, PILLARS, isChannel } from "@/lib/types";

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
  const preset = params.get("for");

  function close() {
    const next = new URLSearchParams(params.toString());
    next.delete("compose");
    next.delete("idea");
    next.delete("metrics");
    next.delete("for");
    const query = next.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  }

  useEffect(() => {
    if (!mode) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      close();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!mode) return null;
  if (mode === "compose") {
    return (
      <div className="modal-back compose-back" onClick={close} role="presentation">
        <Composer formats={formats} bufferConfigured={bufferConfigured} onClose={close} initialChannel={isChannel(preset) ? preset : "LinkedIn"} />
      </div>
    );
  }
  return (
    <div className="modal-back" onClick={close} role="presentation">
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title" onClick={(event) => event.stopPropagation()}>
        {mode === "idea" ? <IdeaForm formats={formats} bufferConfigured={bufferConfigured} onClose={close} /> : null}
        {mode === "metrics" ? <MetricsForm posts={posts} onClose={close} /> : null}
      </div>
    </div>
  );
}

const LIMITS: Record<string, number> = { LinkedIn: 3000, X: 280, Threads: 500, Instagram: 2200, Substack: 10000 };

function Composer({
  formats,
  bufferConfigured,
  onClose,
  initialChannel,
}: {
  formats: DialogFormat[];
  bufferConfigured: boolean;
  onClose: () => void;
  initialChannel: string;
}) {
  const [state, action, pending] = useActionState(draftAction, empty);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<string[]>([initialChannel]);
  const [preview, setPreview] = useState(true);
  const [formatId, setFormatId] = useState("");
  const [mediaNote, setMediaNote] = useState("");
  const tightest = picked.reduce((min, channel) => Math.min(min, LIMITS[channel] ?? 3000), 3000);
  const left = tightest - text.length;
  const primary = picked[0] ?? "LinkedIn";
  return (
    <div className={preview ? "composer-shell" : "composer-shell no-preview"} role="dialog" aria-modal="true" aria-labelledby="dialog-title" onClick={(event) => event.stopPropagation()}>
      <form action={action} className="composer-editor">
        <header className="composer-head">
          <h2 id="dialog-title">Create Post</h2>
          <label className="switch">
            Tags
            <select className="tag-select" name="pillar" defaultValue="" aria-label="Tags">
              <option value="">None</option>
              {PILLARS.map((pillar) => (
                <option key={pillar} value={pillar}>
                  {pillar}
                </option>
              ))}
            </select>
          </label>
          <div className="head-tools">
            <details className="drop">
              <summary className="tz">Templates</summary>
              <div className="drop-menu">
                <button type="button" onClick={() => setFormatId("")}>
                  None
                </button>
                {formats.map((format) => (
                  <button key={format.id} type="button" onClick={() => setFormatId(format.id)}>
                    {format.name}
                  </button>
                ))}
              </div>
            </details>
            <label className="switch">
              <input type="checkbox" checked={preview} onChange={(event) => setPreview(event.target.checked)} />
              Preview
            </label>
            <button className="icon-hit" type="button" onClick={onClose} aria-label="Close">
              <Icon name="close" />
            </button>
          </div>
        </header>
        <div className="composer-body">
          <div className="composer-channels">
            {CHANNELS.map((channel) => (
              <button
                key={channel}
                type="button"
                className={picked.includes(channel) ? "ch-toggle on" : "ch-toggle"}
                aria-pressed={picked.includes(channel)}
                aria-label={channel}
                onClick={() => setPicked((current) => (current.includes(channel) ? current.filter((item) => item !== channel) : [...current, channel]))}
              >
                <NetworkAvatar channel={channel} size={28} />
              </button>
            ))}
          </div>
          {picked.map((channel) => (
            <input key={channel} type="hidden" name="channels" value={channel} />
          ))}
          <input type="hidden" name="formatId" value={formatId} />
          <textarea className="composer" name="text" placeholder="Start writing or get inspired with Templates" autoFocus required value={text} onChange={(event) => setText(event.target.value)} />
          <button type="button" className="drop-file" onClick={() => setMediaNote("Media stays in this draft note. It is not uploaded to Buffer.")}>
            Drag & drop or select a file
            <small>Files are not sent to Buffer from here.</small>
          </button>
          {mediaNote ? <p className="muted">{mediaNote}</p> : null}
          <div className="composer-toolbar">
            <span>{primary}</span>
            <span className={left < 0 ? "over" : ""}>{left}</span>
          </div>
          <p className="sr-only">
            {bufferConfigured
              ? "Save Draft is the only action that runs. Nothing is queued, scheduled, or published."
              : "BUFFER_API_KEY is not set, so Save Draft stays on this machine. Nothing is sent to Buffer."}
          </p>
          {state.message ? <p className={state.ok ? "form-ok" : "form-error"}>{state.message}</p> : null}
        </div>
        <footer className="composer-foot">
          <div className="left">
            <button className="btn-save" type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save Draft"}
            </button>
          </div>
          <div className="right">
            <button type="button" className="btn-outline" disabled title="Drafts only. This app cannot schedule or publish.">
              Next Available
            </button>
            <button type="button" className="btn-schedule" disabled title="Drafts only. This app cannot schedule or publish.">
              Schedule Post
            </button>
          </div>
        </footer>
      </form>
      <aside className="composer-preview">
        <h3>
          {primary} Preview <Icon name="eye" size={14} />
        </h3>
        {text ? (
          <div className="preview-card">
            <div className="who">
              <NetworkAvatar channel={primary} size={28} />
              <span>{primary}</span>
            </div>
            <p>{text}</p>
          </div>
        ) : (
          <div className="preview-empty">
            <p>See your post’s preview here</p>
          </div>
        )}
      </aside>
    </div>
  );
}

function IdeaForm({ formats, bufferConfigured, onClose }: { formats: DialogFormat[]; bufferConfigured: boolean; onClose: () => void }) {
  const [state, action] = useActionState(ideaAction, empty);
  return (
    <form action={action}>
      <header>
        <h2 id="dialog-title">New idea</h2>
        <button className="icon-btn icon-hit" type="button" onClick={onClose} aria-label="Close">
          <Icon name="close" />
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
        <button className="icon-hit" type="button" onClick={onClose} aria-label="Close">
          <Icon name="close" />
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
