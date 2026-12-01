import Link from "next/link";
import { NetworkAvatar } from "./bits";
import { Icon } from "./icons";
import { SyncMenu } from "./sync-button";
import { duplicatePost, deletePost } from "@/app/actions";
import { asFormAction } from "@/lib/form-action";
import { engagementRate } from "@/lib/metrics";
import { addDaysKey, daysInMonth, formatKey, formatTimeEt, isoToKey, pad, weekdayOfKey, zonedKey, zonedParts } from "@/lib/time";
import { PILLARS, type ChannelKey, type Post } from "@/lib/types";

const SLOT_TIMES: Record<string, string[]> = {
  LinkedIn: ["09:59", "09:57", "09:40", "09:48", "09:13"],
  Threads: ["09:34", "10:21", "09:34", "09:12", "10:02"],
  X: ["11:32", "10:05", "16:10", "11:15", "09:45"],
};

export function PublishScreen({
  posts,
  channel,
  tab,
  view,
  cal,
  anchor,
  month,
  more,
  pillar,
  owner,
  syncLabel,
}: {
  posts: Post[];
  channel: ChannelKey | null;
  tab: "queue" | "drafts" | "sent";
  view: "list" | "calendar" | "board";
  cal: "week" | "month";
  anchor: string;
  month: string;
  more: boolean;
  pillar: string | null;
  owner: string;
  syncLabel: string;
}) {
  const now = new Date();
  const today = zonedKey(now);
  const scoped = posts.filter((post) => !pillar || post.pillar === pillar);
  const counts = {
    queue: scoped.filter((post) => post.status === "Scheduled").length,
    drafts: scoped.filter((post) => post.status === "Drafting").length,
    sent: scoped.filter((post) => post.status === "Posted" || post.status === "Follow-up").length,
  };
  const sentThisWeek = scoped.filter((post) => {
    if (post.status !== "Posted" && post.status !== "Follow-up") return false;
    const key = isoToKey(post.date);
    if (!key) return false;
    const start = addDaysKey(today, -weekdayOfKey(today));
    return key >= start && key <= addDaysKey(start, 6);
  }).length;

  function href(extra: Record<string, string | null | undefined>) {
    const next = new URLSearchParams();
    const values: Record<string, string | null | undefined> = {
      channel: channel ?? undefined,
      pillar: pillar ?? undefined,
      tab: view === "list" ? tab : undefined,
      view: view === "list" ? undefined : view,
      cal: view === "calendar" ? cal : undefined,
      start: view === "calendar" && cal === "week" ? anchor : undefined,
      month: view === "calendar" && cal === "month" ? month : undefined,
      more: more ? "1" : undefined,
      ...extra,
    };
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
    }
    const built = next.toString();
    return built ? `/publish?${built}` : "/publish";
  }

  return (
    <div className="publish">
      <header className="pub-top">
        <div className="pub-title">
          {channel ? (
            <>
              <NetworkAvatar channel={channel} size={36} />
              <div>
                <h1>{channel}</h1>
                <p>
                  {sentThisWeek} {sentThisWeek === 1 ? "post" : "posts"} sent this week
                </p>
              </div>
            </>
          ) : (
            <>
              <Icon name="publish" size={18} />
              <h1>Publish</h1>
            </>
          )}
        </div>
        <div className="pub-tools">
          <div className="segment" role="tablist" aria-label="Publish view">
            <Link href={href({ view: "calendar", cal: "week", tab: null, start: today, month: today.slice(0, 7) })} className={view === "calendar" ? "on" : ""}>
              <Icon name="publish" size={14} /> Calendar
            </Link>
            <Link href={href({ view: null, cal: null, start: null, month: null, tab: tab === "queue" ? null : tab })} className={view === "list" ? "on" : ""}>
              List
            </Link>
            <Link href={href({ view: "board", cal: null, start: null, month: null, tab: null })} className={view === "board" ? "on" : ""}>
              Board
            </Link>
          </div>
          <Link className="btn-outline" href={href({ compose: "1" })}>
            <Icon name="plus" size={14} /> New Post
          </Link>
        </div>
      </header>

      {view === "calendar" ? (
        <CalendarView posts={scoped} channel={channel} cal={cal} anchor={anchor} month={month} today={today} href={href} syncLabel={syncLabel} pillar={pillar} />
      ) : view === "board" ? (
        <BoardView posts={scoped} />
      ) : (
        <>
          <div className="tab-row">
            <nav className="tabs">
              <Link href={href({ tab: null })} className={tab === "queue" ? "on" : ""}>
                Queue {counts.queue}
              </Link>
              <Link href={href({ tab: "drafts" })} className={tab === "drafts" ? "on" : ""}>
                Drafts {counts.drafts}
              </Link>
              <Link href={href({ tab: "sent" })} className={tab === "sent" ? "on" : ""}>
                Sent {counts.sent}
              </Link>
            </nav>
            <div className="tab-tools">
              <FilterMenu href={href} pillar={pillar} />
              <span className="tz">
                <Icon name="globe" size={14} /> New York
              </span>
              <SyncMenu initial={syncLabel} />
            </div>
          </div>
          {tab === "queue" ? (
            <QueueColumn posts={scoped} channel={channel} today={today} more={more} href={href} owner={owner} />
          ) : tab === "drafts" ? (
            <DraftColumn posts={scoped.filter((post) => post.status === "Drafting")} today={today} owner={owner} />
          ) : (
            <SentColumn posts={scoped.filter((post) => post.status === "Posted" || post.status === "Follow-up")} owner={owner} />
          )}
        </>
      )}
    </div>
  );
}

function FilterMenu({ href, pillar }: { href: (extra: Record<string, string | null | undefined>) => string; pillar: string | null }) {
  return (
    <details className="drop">
      <summary className="tz">
        <Icon name="filter" size={14} /> {pillar ?? "Filter"}
      </summary>
      <div className="drop-menu">
        <Link href={href({ pillar: null })}>All tags</Link>
        {PILLARS.map((item) => (
          <Link key={item} href={href({ pillar: item })}>
            {item}
          </Link>
        ))}
      </div>
    </details>
  );
}

function QueueColumn({
  posts,
  channel,
  today,
  more,
  href,
  owner,
}: {
  posts: Post[];
  channel: ChannelKey | null;
  today: string;
  more: boolean;
  href: (extra: Record<string, string | null | undefined>) => string;
  owner: string;
}) {
  const channels: ChannelKey[] = channel && channel in SLOT_TIMES ? [channel] : ["Threads", "LinkedIn", "X"];
  const start = addDaysKey(today, 1);
  const days = more ? 14 : 7;
  const rows = queueRows(posts, channels, start, days);
  const grouped = groupRows(rows);
  return (
    <div className="queue-col">
      {grouped.map((day) => (
        <section key={day.key}>
          <h2 className="day-title">{dayHeading(day.key, today)}</h2>
          {day.rows.map((row, index) =>
            row.kind === "empty" ? (
              <div className="slot-row" key={`${row.key}-${row.channel}-${index}`}>
                <div className="slot-when">{row.time}</div>
                <Link className="slot-empty" href={href({ compose: "1", for: row.channel })}>
                  <NetworkAvatar channel={row.channel} size={18} /> + New
                </Link>
              </div>
            ) : (
              <FilledRow key={row.post.id} post={row.post} time={row.time} kind="planned" owner={owner} />
            ),
          )}
        </section>
      ))}
      {more ? null : (
        <Link className="more-times" href={href({ more: "1" })}>
          + More Recommended Times
        </Link>
      )}
    </div>
  );
}

function DraftColumn({ posts, today, owner }: { posts: Post[]; today: string; owner: string }) {
  if (!posts.length) {
    return (
      <div className="queue-col">
        <div className="feed-empty">
          <h2>No drafts yet</h2>
          <p>Save a draft from New Post. This app cannot add to the queue or publish.</p>
        </div>
      </div>
    );
  }
  const groups = new Map<string, Post[]>();
  for (const post of posts) {
    const key = isoToKey(post.date) ?? "none";
    const list = groups.get(key) ?? [];
    list.push(post);
    groups.set(key, list);
  }
  const keys = [...groups.keys()].sort((a, b) => (a === "none" ? -1 : b === "none" ? 1 : a.localeCompare(b)));
  return (
    <div className="queue-col">
      {keys.map((key) => (
        <section key={key}>
          <h2 className="day-title">{key === "none" ? "Unscheduled" : dayHeading(key, today)}</h2>
          {groups.get(key)!.map((post) => (
            <FilledRow key={post.id} post={post} time={key === "none" ? "No time" : clock(post.date)} kind="draft" owner={owner} />
          ))}
        </section>
      ))}
    </div>
  );
}

function SentColumn({ posts, owner }: { posts: Post[]; owner: string }) {
  if (!posts.length) {
    return (
      <div className="queue-col">
        <div className="feed-empty">
          <h2>No sent posts</h2>
          <p>Published posts show up here after a sync or a manual metric entry.</p>
        </div>
      </div>
    );
  }
  const groups = new Map<string, Post[]>();
  const sorted = [...posts].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  for (const post of sorted) {
    const key = isoToKey(post.date) ?? "none";
    const list = groups.get(key) ?? [];
    list.push(post);
    groups.set(key, list);
  }
  return (
    <div className="queue-col">
      {[...groups.entries()].map(([key, items]) => (
        <section key={key}>
          <h2 className="day-title">{key === "none" ? "No date" : formatKey(key, { weekday: "long", month: "long", day: "numeric" })}</h2>
          {items.map((post) => (
            <FilledRow key={post.id} post={post} time={clock(post.date)} kind="sent" owner={owner} />
          ))}
        </section>
      ))}
    </div>
  );
}

function FilledRow({ post, time, kind, owner }: { post: Post; time: string; kind: "draft" | "planned" | "sent"; owner: string }) {
  const network = post.channels[0] ?? "LinkedIn";
  const body = (post.body || "").trim();
  const clipped = body.length > 180;
  const shown = clipped ? `${body.slice(0, 180).trimEnd()}… ` : body;
  const rate = engagementRate(post).value;
  return (
    <div className="slot-row">
      <div className="slot-when">
        {time}
        {kind === "draft" ? (
          <span className="kind draft">
            <Icon name="pencil" size={12} /> Draft
          </span>
        ) : kind === "sent" ? (
          <span className="kind custom">Custom</span>
        ) : null}
      </div>
      <article className="post-card">
        <div className="who">
          <NetworkAvatar channel={network} size={28} />
          <span>{owner}</span>
        </div>
        {post.title && post.title !== body ? <h3>{post.title}</h3> : null}
        {shown ? (
          <p className="body-copy">
            {shown}
            {clipped ? (
              <Link className="see" href={`/posts/${post.id}`}>
                see more
              </Link>
            ) : null}
          </p>
        ) : null}
        <div className="tag-row" title={post.pillar ?? "Tag"}>
          <Icon name="tag" size={14} />
          {post.pillar ? <span>{post.pillar}</span> : null}
        </div>
        {kind === "sent" ? (
          <div className="metric-row">
            <Metric icon="thumb" label="Reactions" value={num(post.reactions)} />
            <Metric icon="comment" label="Comments" value={num(post.comments)} />
            <Metric icon="reach" label="Eng. Rate" value={rate == null ? "—" : `${Math.round(rate)}%`} />
            <Metric icon="eye" label="Impressions" value={num(post.impressions)} />
            <Metric icon="reach" label="Reach" value={num(post.reach)} />
          </div>
        ) : null}
        <footer className="card-foot">
          {kind === "draft" ? (
            <span>You created this {ago(post.createdAt)}</span>
          ) : kind === "planned" ? (
            <span>Planned here only. Not sent to Buffer.</span>
          ) : (
            <span className="via">Published via {network}</span>
          )}
          <span className="card-tools">
            {kind === "draft" ? (
              <button type="button" className="btn-queue" disabled title="Drafts only. This app cannot add to the queue or publish.">
                Add to Queue
              </button>
            ) : kind === "planned" ? null : (
              <Link className="btn-go" href={post.url || `/posts/${post.id}`}>
                Go to post <Icon name="external" size={13} />
              </Link>
            )}
            <Link className="icon-hit" href={`/posts/${post.id}`} aria-label="Edit">
              <Icon name="pencil" size={15} />
            </Link>
            <details className="kebab">
              <summary className="icon-hit" aria-label="Post actions">
                <Icon name="more" />
              </summary>
              <div className="kebab-menu">
                <form action={asFormAction(duplicatePost)}>
                  <input type="hidden" name="id" value={post.id} />
                  <button type="submit">Duplicate</button>
                </form>
                <form action={asFormAction(deletePost)}>
                  <input type="hidden" name="id" value={post.id} />
                  <button type="submit">Delete</button>
                </form>
              </div>
            </details>
          </span>
        </footer>
      </article>
    </div>
  );
}

function Metric({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div>
      <span>
        <Icon name={icon} size={13} /> {label}
      </span>
      <strong>{value}</strong>
    </div>
  );
}

function BoardView({ posts }: { posts: Post[] }) {
  const columns = [
    { id: "queue", label: "Queue", items: posts.filter((post) => post.status === "Scheduled") },
    { id: "drafts", label: "Drafts", items: posts.filter((post) => post.status === "Drafting") },
    { id: "sent", label: "Sent", items: posts.filter((post) => post.status === "Posted" || post.status === "Follow-up") },
  ];
  return (
    <div className="board-view">
      {columns.map((column) => (
        <section key={column.id}>
          <h2>
            {column.label} <span>{column.items.length}</span>
          </h2>
          {column.items.slice(0, 12).map((post) => (
            <Link key={post.id} href={`/posts/${post.id}`} className="idea-card">
              <strong>{post.title}</strong>
              <p>{post.channels[0] ?? "No channel"}</p>
            </Link>
          ))}
        </section>
      ))}
    </div>
  );
}

function CalendarView({
  posts,
  cal,
  anchor,
  month,
  today,
  href,
  syncLabel,
  pillar,
}: {
  posts: Post[];
  channel: ChannelKey | null;
  cal: "week" | "month";
  anchor: string;
  month: string;
  today: string;
  href: (extra: Record<string, string | null | undefined>) => string;
  syncLabel: string;
  pillar: string | null;
}) {
  const sunday = addDaysKey(anchor, -weekdayOfKey(anchor));
  const saturday = addDaysKey(sunday, 6);
  const label = cal === "month" ? formatKey(`${month}-01`, { month: "long", year: "numeric" }) : spanLabel(sunday, saturday);
  const prev = cal === "month" ? shiftMonth(month, -1) : addDaysKey(sunday, -7);
  const next = cal === "month" ? shiftMonth(month, 1) : addDaysKey(sunday, 7);
  return (
    <>
      <div className="cal-bar">
        <div className="cal-nav">
          <Link className="icon-hit" href={cal === "month" ? href({ month: prev, start: null }) : href({ start: prev })} aria-label="Previous">
            <Icon name="chevron-left" />
          </Link>
          <Link className="icon-hit" href={cal === "month" ? href({ month: next, start: null }) : href({ start: next })} aria-label="Next">
            <Icon name="chevron" />
          </Link>
          <strong>{label}</strong>
          <Link className="today-btn" href={href({ start: today, month: today.slice(0, 7), cal })}>
            Today
          </Link>
          <details className="drop">
            <summary className="today-btn">
              {cal === "month" ? "Month" : "Week"}
            </summary>
            <div className="drop-menu">
              <Link href={href({ cal: "week", start: today, month: null })}>Week</Link>
              <Link href={href({ cal: "month", month: today.slice(0, 7), start: null })}>Month</Link>
            </div>
          </details>
        </div>
        <div className="cal-tools">
          <FilterMenu href={href} pillar={pillar} />
          <Link className="tz" href={href({ tab: "drafts", view: null, cal: null })}>
            No Date
          </Link>
          <span className="tz">
            <Icon name="globe" size={14} /> New York
          </span>
          <SyncMenu initial={syncLabel} />
        </div>
      </div>
      {cal === "month" ? <MonthGrid posts={posts} month={month} today={today} /> : <WeekGrid posts={posts} sunday={sunday} today={today} />}
    </>
  );
}

function WeekGrid({ posts, sunday, today }: { posts: Post[]; sunday: string; today: string }) {
  const days = Array.from({ length: 7 }, (_, index) => addDaysKey(sunday, index));
  const hours = [8, 10, 12, 14, 16, 18, 20];
  const startHour = 8;
  return (
    <div>
      <div className="week-head">
        <div />
        {days.map((day) => (
          <div key={day} className={day === today ? "is-today" : ""}>
            <span className="dow">{formatKey(day, { weekday: "long" })}</span>
            <span className="dom">{Number(day.slice(8))}</span>
          </div>
        ))}
      </div>
      <div className="week-body">
        <div className="week-hours">
          {hours.map((hour) => (
            <span key={hour}>{hourLabel(hour)}</span>
          ))}
        </div>
        {days.map((day) => (
          <div key={day} className={day === today ? "week-col today" : "week-col"}>
            {hours.map((hour) => (
              <span key={hour} className="hour-line" />
            ))}
            {posts
              .filter((post) => isoToKey(post.date) === day && post.status !== "Idea")
              .map((post) => (
                <Link key={post.id} href={`/posts/${post.id}`} className="cal-chip" style={{ top: chipTop(post.date, startHour) }}>
                  <small>{clock(post.date)}</small>
                  {post.title}
                </Link>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function MonthGrid({ posts, month, today }: { posts: Post[]; month: string; today: string }) {
  const cells = sundayMonth(month);
  return (
    <div className="month-wrap">
      <div className="m-dows">
        {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((day) => (
          <div key={day} className="m-dow">
            {day}
          </div>
        ))}
      </div>
      <div className="m-grid">
        {cells.map((key) => {
          const past = key < today;
          const inMonth = key.startsWith(month);
          const items = posts.filter((post) => isoToKey(post.date) === key).slice(0, 3);
          return (
            <div key={key} className={past ? "mcell past" : inMonth ? "mcell" : "mcell out"}>
              {key === today ? <span className="today-circle">{Number(key.slice(8))}</span> : <div className="mnum">{Number(key.slice(8))}</div>}
              {items.map((post) => (
                <Link key={post.id} href={`/posts/${post.id}`} className="mini-event">
                  {post.title}
                </Link>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

type SlotRow =
  | { kind: "empty"; key: string; time: string; channel: ChannelKey; sort: number }
  | { kind: "post"; key: string; time: string; channel: ChannelKey; sort: number; post: Post };

function queueRows(posts: Post[], channels: ChannelKey[], start: string, days: number): SlotRow[] {
  const scheduled = posts.filter((post) => post.status === "Scheduled");
  const used = new Set<string>();
  const rows: SlotRow[] = [];
  for (let index = 0; index < days; index += 1) {
    const key = addDaysKey(start, index);
    for (const channel of channels) {
      const list = SLOT_TIMES[channel] ?? ["09:30"];
      const time = from24(list[index % list.length]);
      const match = scheduled.find((post) => !used.has(post.id) && isoToKey(post.date) === key && post.channels.includes(channel));
      if (match) {
        used.add(match.id);
        const when = clock(match.date);
        rows.push({ kind: "post", key, time: when, channel, sort: toMinutes(when), post: match });
      } else {
        rows.push({ kind: "empty", key, time, channel, sort: toMinutes(time) });
      }
    }
  }
  for (const post of scheduled) {
    if (used.has(post.id)) continue;
    const key = isoToKey(post.date) ?? "none";
    const when = clock(post.date);
    rows.push({ kind: "post", key, time: when, channel: post.channels[0] ?? "LinkedIn", sort: toMinutes(when), post });
  }
  return rows;
}

function groupRows(rows: SlotRow[]) {
  const map = new Map<string, SlotRow[]>();
  for (const row of rows) {
    const list = map.get(row.key) ?? [];
    list.push(row);
    map.set(row.key, list);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, list]) => ({ key, rows: list.sort((a, b) => a.sort - b.sort) }));
}

function dayHeading(key: string, today: string) {
  const date = formatKey(key, { month: "long", day: "numeric" });
  if (key === today) return `Today, ${date}`;
  if (key === addDaysKey(today, 1)) return `Tomorrow, ${date}`;
  return formatKey(key, { weekday: "long", month: "long", day: "numeric" });
}

function clock(iso: string | null): string {
  return formatTimeEt(iso)?.replace(" ET", "") ?? "No time";
}

function from24(value: string): string {
  const [hour, minute] = value.split(":").map(Number);
  const suffix = hour < 12 ? "AM" : "PM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${pad(minute)} ${suffix}`;
}

function toMinutes(label: string): number {
  const match = label.match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!match) return 0;
  let hour = Number(match[1]) % 12;
  if (match[3].toUpperCase() === "PM") hour += 12;
  return hour * 60 + Number(match[2]);
}

function ago(iso: string): string {
  const days = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000));
  if (days < 1) return "today";
  if (days === 1) return "1 day ago";
  if (days < 45) return `${days} days ago`;
  const months = Math.round(days / 30);
  if (months < 12) return months === 1 ? "1 month ago" : `${months} months ago`;
  const years = Math.round(months / 12);
  return years === 1 ? "1 year ago" : `${years} years ago`;
}

function num(value: number | null): string {
  if (value == null) return "—";
  return value.toLocaleString("en-US");
}

function spanLabel(start: string, end: string): string {
  if (start.slice(0, 7) === end.slice(0, 7)) return formatKey(start, { month: "long", year: "numeric" });
  const left = formatKey(start, { month: "short" });
  const right = formatKey(end, { month: "short" });
  return `${left}–${right} ${end.slice(0, 4)}`;
}

function shiftMonth(month: string, delta: number): string {
  const [year, mon] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, mon - 1 + delta, 1));
  return date.toISOString().slice(0, 7);
}

function sundayMonth(month: string): string[] {
  const start = `${month}-01`;
  const end = `${month}-${pad(daysInMonth(month))}`;
  const gridStart = addDaysKey(start, -weekdayOfKey(start));
  const gridEnd = addDaysKey(end, 6 - weekdayOfKey(end));
  const cells: string[] = [];
  for (let key = gridStart; key <= gridEnd; key = addDaysKey(key, 1)) cells.push(key);
  return cells;
}

function hourLabel(hour: number): string {
  const suffix = hour < 12 ? "AM" : "PM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12} ${suffix}`;
}

function chipTop(iso: string | null, startHour: number): number {
  if (!iso || /^\d{4}-\d{2}-\d{2}$/.test(iso)) return 4;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 4;
  const zoned = zonedParts(date);
  const hours = zoned.hour + zoned.minute / 60;
  return Math.max(2, (hours - startHour) * 42 + 2);
}
