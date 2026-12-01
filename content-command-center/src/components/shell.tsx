"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Bolt, NetworkAvatar } from "./bits";
import { Dialogs, type DialogFormat, type DialogPost } from "./dialogs";
import { Icon } from "./icons";
import type { ChannelKey } from "@/lib/types";

export interface ShellChannel {
  key: ChannelKey;
  count: number;
  avatarUrl: string | null;
}

const BUFFER_KEYS: ChannelKey[] = ["LinkedIn", "X", "Threads"];

export function Shell({
  children,
  owner,
  dataset,
  bufferConfigured,
  formats,
  posts,
  channels,
}: {
  children: React.ReactNode;
  owner: string;
  dataset: "notion" | "sample";
  bufferConfigured: boolean;
  formats: DialogFormat[];
  posts: DialogPost[];
  channels: ShellChannel[];
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const channel = params.get("channel");
  const visible = channels.filter((item) => BUFFER_KEYS.includes(item.key));
  const queueTotal = visible.reduce((sum, item) => sum + item.count, 0);
  const channelQuery = channel ? `?channel=${encodeURIComponent(channel)}` : "";

  function close() {
    setOpen(false);
  }

  return (
    <div className="app">
      {open ? <button className="backdrop" aria-label="Close menu" onClick={close} /> : null}
      <aside className={open ? "sidebar open" : "sidebar"}>
        <div className="wordmark">
          <span className="mark">
            <Bolt size={16} />
          </span>
          Content
        </div>
        <details className="new-menu">
          <summary className="btn-new">
            <Icon name="plus" size={15} /> New
          </summary>
          <div className="new-pop">
            <Link href={`/publish${channelQuery}${channelQuery ? "&" : "?"}compose=1`} onClick={close}>
              Post
            </Link>
            <Link href={`/ideas${channelQuery}${channelQuery ? "&" : "?"}idea=1`} onClick={close}>
              Idea
            </Link>
          </div>
        </details>
        <div className="side-scroll">
          <Link href="/" className={pathname === "/" ? "side-link active" : "side-link"} onClick={close}>
            <Icon name="home" /> Home
          </Link>
          <Link href="/ideas" className={pathname.startsWith("/ideas") ? "side-link active" : "side-link"} onClick={close}>
            <Icon name="create" /> Create
          </Link>
          <Link href="/publish" className={pathname.startsWith("/publish") && !channel ? "side-link active" : "side-link"} onClick={close}>
            <Icon name="publish" /> Publish <span className="count">{queueTotal}</span>
          </Link>
          <Link href="/analytics" className={pathname.startsWith("/analytics") && !channel ? "side-link active" : "side-link"} onClick={close}>
            <Icon name="insights" /> Insights
          </Link>
          <div className="side-label">Channels</div>
          {visible.map((item) => {
            const selected = channel === item.key;
            return (
              <div key={item.key}>
                <Link href={`/publish?channel=${item.key}`} className={selected ? "side-link ch-link active" : "side-link ch-link"} onClick={close}>
                  <NetworkAvatar channel={item.key} size={26} />
                  <span>{item.key}</span>
                  <span className="ch-count">{item.count}</span>
                </Link>
                {selected ? (
                  <>
                    <Link href={`/publish?channel=${item.key}`} className={pathname.startsWith("/publish") ? "side-link side-sub active" : "side-link side-sub"} onClick={close}>
                      Publish
                    </Link>
                    <Link href={`/analytics?channel=${item.key}`} className={pathname.startsWith("/analytics") ? "side-link side-sub active" : "side-link side-sub"} onClick={close}>
                      Insights
                    </Link>
                  </>
                ) : null}
              </div>
            );
          })}
          <div className="connect-row">
            <Link href="/setup" title="Instagram" onClick={close}>
              Ig
            </Link>
            <Link href="/setup" title="Substack" onClick={close}>
              S
            </Link>
            <Link href="/setup" className="connect-plus" aria-label="Connect more channels" onClick={close}>
              +
            </Link>
          </div>
        </div>
        <details className="org-menu">
          <summary className="org-sum">
            <span className="org-avatar">{owner.slice(0, 1).toUpperCase()}</span>
            <span>
              <strong>My Organization</strong>
              <span>{dataset === "sample" ? "Sample data" : owner}</span>
            </span>
          </summary>
          <div className="org-pop">
            <Link href="/setup" onClick={close}>
              Settings
            </Link>
            <Link href="/goals" onClick={close}>
              Goals
            </Link>
            <Link href="/hooks" onClick={close}>
              Hooks & formats
            </Link>
            <Link href="/sources" onClick={close}>
              Source pieces
            </Link>
            <Link href="/import" onClick={close}>
              Import
            </Link>
            <form action="/api/auth/logout" method="post">
              <button type="submit">Sign out</button>
            </form>
          </div>
        </details>
      </aside>
      <div className="sheet">
        <div className="sheet-pad">
          <button className="icon-hit menu-btn" type="button" aria-label="Open menu" onClick={() => setOpen(true)}>
            <Icon name="menu" />
          </button>
          {children}
        </div>
      </div>
      <Dialogs bufferConfigured={bufferConfigured} formats={formats} posts={posts} />
    </div>
  );
}
