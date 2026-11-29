import Link from "next/link";
import { getDb } from "@/lib/get-db";
import { selectPlanningWeek } from "@/lib/metrics";
import { addDaysKey, formatLongDate, formatRange, formatShortDate, formatTimeEt, isoToKey, monthGrid, monthKeyFromKey, shiftMonth, weekStartKeyFromKey } from "@/lib/time";
import { isPillar } from "@/lib/types";

export const metadata = { title: "Calendar" };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const db = await getDb();
  const now = new Date();
  const pillar = isPillar(params.pillar) ? params.pillar : null;
  const plan = selectPlanningWeek(now, db.posts, db.settings.weeklyPostTarget, pillar);
  const view = params.view === "month" ? "month" : "week";
  const start = weekStartKeyFromKey(params.start ?? plan.start);
  const end = addDaysKey(start, 6);
  const days = Array.from({ length: 7 }, (_, index) => addDaysKey(start, index));
  const month = params.month ?? monthKeyFromKey(start);
  const posts = db.posts.filter((post) => !pillar || post.pillar === pillar);
  const pillarQuery = pillar ? `&pillar=${pillar}` : "";

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Calendar</h1>
        <p>Dates are shown in America/New_York. Nothing here is a Buffer queue.</p>
      </header>
      <div className="toolbar">
        <div className="view-toggle">
          <Link href={`/calendar?view=week&start=${start}${pillarQuery}`} className={view === "week" ? "active" : ""}>
            Week
          </Link>
          <Link href={`/calendar?view=month&month=${month}${pillarQuery}`} className={view === "month" ? "active" : ""}>
            Month
          </Link>
        </div>
        {view === "week" ? (
          <>
            <Link className="btn" href={`/calendar?view=week&start=${addDaysKey(start, -7)}${pillarQuery}`}>
              Previous
            </Link>
            <Link className="btn" href={`/calendar?view=week&start=${addDaysKey(start, 7)}${pillarQuery}`}>
              Next
            </Link>
            <strong>{formatRange(start, end)}</strong>
          </>
        ) : (
          <>
            <Link className="btn" href={`/calendar?view=month&month=${shiftMonth(month, -1)}${pillarQuery}`}>
              Previous
            </Link>
            <Link className="btn" href={`/calendar?view=month&month=${shiftMonth(month, 1)}${pillarQuery}`}>
              Next
            </Link>
            <strong>{formatLongDate(`${month}-01`).replace(/^[A-Za-z]+ /, "")}</strong>
          </>
        )}
      </div>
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
    </>
  );
}
