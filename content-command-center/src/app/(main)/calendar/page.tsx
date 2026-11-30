import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { getDb } from "@/lib/get-db";
import { selectPlanningWeek } from "@/lib/metrics";
import { addDaysKey, formatLongDate, formatRange, formatShortDate, formatTimeEt, isoToKey, monthGrid, monthKeyFromKey, shiftMonth, weekStartKeyFromKey } from "@/lib/time";
import { isChannel, isPillar } from "@/lib/types";

export const metadata = { title: "Calendar" };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const now = new Date();
  const pillar = isPillar(params.pillar) ? params.pillar : null;
  const channel = isChannel(params.channel) ? params.channel : null;
  const scoped = db.posts.filter((post) => !channel || post.channels.includes(channel));
  const plan = selectPlanningWeek(now, scoped, db.settings.weeklyPostTarget, pillar);
  const view = params.view === "month" ? "month" : "week";
  const start = weekStartKeyFromKey(params.start ?? plan.start);
  const end = addDaysKey(start, 6);
  const days = Array.from({ length: 7 }, (_, index) => addDaysKey(start, index));
  const month = params.month ?? monthKeyFromKey(start);
  const posts = scoped.filter((post) => !pillar || post.pillar === pillar);
  const extra = `${pillar ? `&pillar=${pillar}` : ""}${channel ? `&channel=${channel}` : ""}`;

  return (
    <div className="panels">
      <PageHeader
        title="Calendar"
        subtitle="America/New_York. This calendar plans posts. It does not publish them."
        action={{ href: `/?compose=1${channel ? `&channel=${channel}` : ""}`, label: "New draft" }}
      />
      <div className="toolbar">
        <div className="view-toggle">
          <Link href={`/calendar?view=week&start=${start}${extra}`} className={view === "week" ? "active" : ""}>
            Week
          </Link>
          <Link href={`/calendar?view=month&month=${month}${extra}`} className={view === "month" ? "active" : ""}>
            Month
          </Link>
        </div>
        {view === "week" ? (
          <>
            <Link className="btn" href={`/calendar?view=week&start=${addDaysKey(start, -7)}${extra}`}>
              Previous
            </Link>
            <Link className="btn" href={`/calendar?view=week&start=${addDaysKey(start, 7)}${extra}`}>
              Next
            </Link>
            <strong>{formatRange(start, end)}</strong>
          </>
        ) : (
          <>
            <Link className="btn" href={`/calendar?view=month&month=${shiftMonth(month, -1)}${extra}`}>
              Previous
            </Link>
            <Link className="btn" href={`/calendar?view=month&month=${shiftMonth(month, 1)}${extra}`}>
              Next
            </Link>
            <strong>{formatLongDate(`${month}-01`).replace(/^[A-Za-z]+ /, "")}</strong>
          </>
        )}
      </div>
      <div className="panel">
      {view === "week" ? (
        <div className="cal-week">
          {days.map((day) => {
            const items = posts.filter((post) => isoToKey(post.date) === day);
            return (
              <section className="cal-day" key={day}>
                <header>
                  <div className="dow">{formatLongDate(day).split(" ")[0]}</div>
                  <strong>{formatShortDate(day)}</strong>
                </header>
                {items.map((post) => (
                  <Link key={post.id} href={`/posts/${post.id}`} className={`event ${post.pillar?.toLowerCase() ?? ""}`}>
                    <strong>{post.title}</strong>
                    <small>
                      {post.status}
                      {formatTimeEt(post.date) ? ` · ${formatTimeEt(post.date)}` : ""}
                      {post.channels.length ? ` · ${post.channels.join(", ")}` : ""}
                    </small>
                  </Link>
                ))}
              </section>
            );
          })}
        </div>
      ) : (
        <div className="month-grid">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label) => (
            <div key={label} className="month-dow">
              {label}
            </div>
          ))}
          {monthGrid(month).map((cell) => {
            const items = cell.inMonth ? posts.filter((post) => isoToKey(post.date) === cell.key) : [];
            return (
              <div key={cell.key} className={cell.inMonth ? "month-cell" : "month-cell off"}>
                {cell.inMonth ? <div className="num">{Number(cell.key.slice(8))}</div> : null}
                {items.slice(0, 3).map((post) => (
                  <Link key={post.id} href={`/posts/${post.id}`} className={`mini-event ${post.pillar?.toLowerCase() ?? ""}`}>
                    {post.title}
                  </Link>
                ))}
                {items.length > 3 ? <div className="muted">+{items.length - 3}</div> : null}
              </div>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}
