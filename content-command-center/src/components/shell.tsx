"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Bolt } from "./bits";
import { Dialogs, type DialogFormat, type DialogPost } from "./dialogs";
import { syncBuffer } from "@/app/actions";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/calendar", label: "Calendar" },
  { href: "/queue", label: "Queue" },
  { href: "/ideas", label: "Ideas" },
  { href: "/sources", label: "Source pieces" },
  { href: "/analytics", label: "Analytics" },
  { href: "/goals", label: "Goals" },
  { href: "/hooks", label: "Hooks & formats" },
  { href: "/import", label: "Import" },
];

const PILLARS = [
  { name: "Body", className: "body" },
  { name: "Business", className: "business" },
  { name: "Room", className: "room" },
  { name: "Personal", className: "personal" },
];

export function Shell({
  children,
  owner,
  dataset,
  bufferConfigured,
  syncLabel,
  formats,
  posts,
}: {
  children: React.ReactNode;
  owner: string;
  dataset: "notion" | "sample";
  bufferConfigured: boolean;
  syncLabel: string;
  formats: DialogFormat[];
  posts: DialogPost[];
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const pillar = params.get("pillar");

  function href(path: string) {
    if (!pillar) return path;
    const [base, query = ""] = path.split("?");
    const next = new URLSearchParams(query);
    next.set("pillar", pillar);
    return `${base}?${next.toString()}`;
  }

  function pillarHref(name: string) {
    const next = new URLSearchParams(params.toString());
    next.delete("compose");
    next.delete("idea");
    next.delete("metrics");
    if (pillar === name) next.delete("pillar");
    else next.set("pillar", name);
    const query = next.toString();
    return query ? `${pathname}?${query}` : pathname;
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="bolt">
            <Bolt />
          </span>
          <div>
            <strong>{owner}</strong>
            <span>Content</span>
          </div>
        </div>
        <Link className="create-btn" href={href("/?compose=1")}>
          <Bolt size={14} /> Create
        </Link>
        <nav className="nav-scroll">
          {LINKS.map((link) => {
            const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link key={link.href} href={href(link.href)} className={active ? "nav-link active" : "nav-link"}>
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="nav-label">Pillars</div>
        <nav>
          {PILLARS.map((item) => (
            <Link key={item.name} href={pillarHref(item.name)} className={pillar === item.name ? "nav-link pillar-link active" : "nav-link pillar-link"}>
              <span className={`dot ${item.className}`} />
              {item.name}
            </Link>
          ))}
        </nav>
        <div className="sidebar-foot">
          <Link href="/setup" className={pathname.startsWith("/setup") ? "nav-link active" : "nav-link"}>
            Setup & help
          </Link>
          <form action="/api/auth/logout" method="post">
            <button className="nav-link" type="submit" style={{ width: "100%", background: "transparent", border: 0, textAlign: "left" }}>
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="main">
        {dataset === "sample" ? (
          <div className="sample-banner">Sample data for development. Every title is marked [Sample]. These numbers are not Brian&apos;s.</div>
        ) : null}
        <div className="topbar">
          <SyncControl initial={syncLabel} />
        </div>
        {pillar ? (
          <p className="muted" style={{ marginTop: 0 }}>
            Showing {pillar}. <Link href={pathname}>Clear</Link>
          </p>
        ) : null}
        {children}
      </div>
      <Dialogs bufferConfigured={bufferConfigured} formats={formats} posts={posts} />
    </div>
  );
}

function SyncControl({ initial }: { initial: string }) {
  const [label, setLabel] = useState(initial);
  const [pending, setPending] = useState(false);
  const router = useRouter();

  async function onClick() {
    setPending(true);
    const result = await syncBuffer();
    setLabel(result.message);
    setPending(false);
    router.refresh();
  }

  return (
    <button className="sync-btn" type="button" onClick={onClick} disabled={pending}>
      {pending ? "Syncing…" : "Sync"}
      <small>{label}</small>
    </button>
  );
}
