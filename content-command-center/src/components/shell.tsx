"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Bolt, ChannelFace } from "./bits";
import { Dialogs, type DialogFormat, type DialogPost } from "./dialogs";
import { syncBuffer } from "@/app/actions";
import { CHANNELS, type ChannelKey } from "@/lib/types";

export interface ShellChannel {
  key: ChannelKey;
  count: number;
  avatarUrl: string | null;
}

const SECTIONS: { label: string; links: { href: string; label: string; icon: IconName }[] }[] = [
  {
    label: "Create",
    links: [
      { href: "/ideas", label: "Ideas", icon: "idea" },
      { href: "/hooks", label: "Hooks & formats", icon: "hook" },
    ],
  },
  {
    label: "Publish",
    links: [
      { href: "/queue", label: "Queue", icon: "queue" },
      { href: "/queue?status=Drafting", label: "Drafts", icon: "draft" },
    ],
  },
  {
    label: "Analyze",
    links: [
      { href: "/", label: "Overview", icon: "home" },
      { href: "/analytics", label: "Analytics", icon: "chart" },
    ],
  },
  {
    label: "Calendar",
    links: [{ href: "/calendar", label: "Calendar", icon: "cal" }],
  },
  {
    label: "Library",
    links: [
      { href: "/goals", label: "Goals", icon: "goal" },
      { href: "/sources", label: "Source pieces", icon: "source" },
      { href: "/import", label: "Import", icon: "import" },
    ],
  },
];

export function Shell({
  children,
  owner,
  dataset,
  bufferConfigured,
  syncLabel,
  formats,
  posts,
  channels,
}: {
  children: React.ReactNode;
  owner: string;
  dataset: "notion" | "sample";
  bufferConfigured: boolean;
  syncLabel: string;
  formats: DialogFormat[];
  posts: DialogPost[];
  channels: ShellChannel[];
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const channel = params.get("channel");
  const title = pageTitle(pathname, params.get("status"));

  function keep(path: string) {
    const [base, query = ""] = path.split("?");
    const next = new URLSearchParams(query);
    if (channel) next.set("channel", channel);
    const built = next.toString();
    return built ? `${base}?${built}` : base;
  }

  function channelHref(key: string | null) {
    const next = new URLSearchParams(params.toString());
    next.delete("compose");
    next.delete("idea");
    next.delete("metrics");
    if (key) next.set("channel", key);
    else next.delete("channel");
    const built = next.toString();
    return built ? `${pathname}?${built}` : pathname;
  }

  function composeHref() {
    const next = new URLSearchParams(params.toString());
    next.delete("idea");
    next.delete("metrics");
    next.set("compose", "1");
    return `${pathname}?${next.toString()}`;
  }

  return (
    <div className={collapsed ? "app collapsed" : "app"}>
      {open ? <button className="backdrop" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}
      <aside className={open ? "sidebar open" : "sidebar"}>
        <div className="brand-row">
          <span className="bolt">
            <Bolt size={16} />
          </span>
          <div className="brand-copy">
            <strong>{owner}</strong>
            <span>Content</span>
          </div>
          <button className="collapse-btn" type="button" aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setCollapsed((value) => !value)}>
            <Icon name={collapsed ? "expand" : "collapse"} />
          </button>
        </div>
        <div className="side-scroll">
          <div className="nav-label">Channels</div>
          {channels
            .filter((item) => item.key === "LinkedIn" || item.key === "X" || item.key === "Threads")
            .map((item) => (
              <Link key={item.key} href={channelHref(channel === item.key ? null : item.key)} className={channel === item.key ? "channel-link active" : "channel-link"} onClick={() => setOpen(false)}>
                <ChannelFace channel={item.key} avatarUrl={item.avatarUrl} />
                <span>{item.key}</span>
                <span className="channel-count">{item.count}</span>
              </Link>
            ))}
          {SECTIONS.map((section) => (
            <div key={section.label}>
              <div className="nav-label">{section.label}</div>
              {section.links.map((link) => {
                const active = isActive(pathname, params.get("status"), link.href);
                return (
                  <Link key={link.href} href={keep(link.href)} className={active ? "nav-link active" : "nav-link"} onClick={() => setOpen(false)}>
                    <Icon name={link.icon} />
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
        <div className="side-foot">
          <Link href={keep("/setup")} className={pathname.startsWith("/setup") ? "nav-link active" : "nav-link"}>
            <Icon name="settings" />
            <span>Settings</span>
          </Link>
          <form action="/api/auth/logout" method="post">
            <button className="nav-link" type="submit">
              <Icon name="out" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button className="icon-btn menu-btn" type="button" aria-label="Open menu" onClick={() => setOpen(true)}>
            <Icon name="menu" />
          </button>
          <h1>{title}</h1>
          <div className="chip-row">
            <Link href={channelHref(null)} className={!channel ? "chip-link all active" : "chip-link all"}>
              All channels
            </Link>
            {CHANNELS.map((key) => {
              const meta = channels.find((item) => item.key === key);
              return (
                <Link key={key} href={channelHref(key)} className={channel === key ? "chip-link active" : "chip-link"}>
                  <ChannelFace channel={key} avatarUrl={meta?.avatarUrl} />
                  {key}
                </Link>
              );
            })}
          </div>
          <div className="top-actions">
            <SyncControl initial={syncLabel} />
            <Link className="btn primary" href={composeHref()}>
              New draft
            </Link>
          </div>
        </header>
        <div className="content">
          {dataset === "sample" ? (
            <div className="sample-banner">Sample data for layout. Every title starts with [Sample]. These numbers are not Brian&apos;s.</div>
          ) : null}
          {children}
        </div>
      </div>
      <Dialogs bufferConfigured={bufferConfigured} formats={formats} posts={posts} />
    </div>
  );
}

function SyncControl({ initial }: { initial: string }) {
  const [label, setLabel] = useState(initial);
  const [pending, setPending] = useState(false);
  const router = useRouter();
  return (
    <button
      className="sync-btn"
      type="button"
      title={label}
      disabled={pending}
      onClick={async () => {
        setPending(true);
        const result = await syncBuffer();
        setLabel(result.message);
        setPending(false);
        router.refresh();
      }}
    >
      {pending ? "Syncing…" : "Sync"}
    </button>
  );
}

function pageTitle(pathname: string, status: string | null) {
  if (pathname === "/") return "Overview";
  if (pathname.startsWith("/queue")) return status === "Drafting" ? "Drafts" : "Queue";
  if (pathname.startsWith("/ideas")) return "Ideas";
  if (pathname.startsWith("/analytics")) return "Analytics";
  if (pathname.startsWith("/calendar")) return "Calendar";
  if (pathname.startsWith("/goals")) return "Goals";
  if (pathname.startsWith("/hooks")) return "Hooks & formats";
  if (pathname.startsWith("/sources")) return "Source pieces";
  if (pathname.startsWith("/import")) return "Import";
  if (pathname.startsWith("/setup")) return "Settings";
  if (pathname.startsWith("/posts")) return "Post";
  return "Content";
}

function isActive(pathname: string, status: string | null, href: string) {
  if (href === "/queue?status=Drafting") return pathname.startsWith("/queue") && status === "Drafting";
  if (href === "/queue") return pathname.startsWith("/queue") && status !== "Drafting";
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

type IconName = "idea" | "hook" | "queue" | "draft" | "home" | "chart" | "cal" | "goal" | "source" | "import" | "settings" | "out" | "menu" | "collapse" | "expand";

function Icon({ name }: { name: IconName }) {
  const common = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (name === "idea") return <svg {...common}><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3 11c.5.4.8 1 .9 1.6h4.2c.1-.6.4-1.2.9-1.6A6 6 0 0 0 12 3z" /></svg>;
  if (name === "hook") return <svg {...common}><path d="M8 6h8M8 12h8M8 18h5" /></svg>;
  if (name === "queue") return <svg {...common}><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></svg>;
  if (name === "draft") return <svg {...common}><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4 11.5-11.5z" /></svg>;
  if (name === "home") return <svg {...common}><path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-8.5z" /></svg>;
  if (name === "chart") return <svg {...common}><path d="M4 19V5M4 19h16M8 16v-5M12 16V8M16 16v-3" /></svg>;
  if (name === "cal") return <svg {...common}><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10h16" /></svg>;
  if (name === "goal") return <svg {...common}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /></svg>;
  if (name === "source") return <svg {...common}><path d="M6 4h9l3 3v13H6zM15 4v3h3" /></svg>;
  if (name === "import") return <svg {...common}><path d="M12 4v10M8 10l4 4 4-4M5 19h14" /></svg>;
  if (name === "settings") return <svg {...common}><circle cx="12" cy="12" r="3" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" /></svg>;
  if (name === "out") return <svg {...common}><path d="M10 7V5a1 1 0 0 1 1-1h8v16h-8a1 1 0 0 1-1-1v-2M4 12h10M7 9l-3 3 3 3" /></svg>;
  if (name === "menu") return <svg {...common}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
  if (name === "expand") return <svg {...common}><path d="M9 6l6 6-6 6" /></svg>;
  return <svg {...common}><path d="M15 6l-6 6 6 6" /></svg>;
}
