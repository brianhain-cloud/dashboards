import { deleteInquiry, saveInquiry, updateGoal } from "@/app/actions";
import { asFormAction } from "@/lib/form-action";
import { Bar } from "@/components/bits";
import { getDb } from "@/lib/get-db";
import { goalProgress, linkedInProgress } from "@/lib/metrics";
import { monthKeyFromDate } from "@/lib/time";

export const metadata = { title: "Goals" };

export default async function GoalsPage() {
  const db = await getDb();
  const now = new Date();
  const month = monthKeyFromDate(now);
  const essays = db.sourcePieces.filter((piece) => piece.type === "A&A essay" && piece.published?.startsWith(month));
  const goals = [...db.goals].sort((a, b) => a.order - b.order);

  return (
    <>
      <header className="page-head">
        <h1 className="page-title">Goals</h1>
        <p>LinkedIn posts count themselves. Athletic &amp; Aware is entered by hand because Substack has no API. Inquiries count every row that isn&apos;t marked passed.</p>
      </header>
      <div className="list">
        {goals.map((goal) => {
          const progress = goalProgress(db, goal, now);
          const linked = goal.kind === "linkedin_posts" ? linkedInProgress(db.posts, goal, now) : null;
          return (
            <article key={goal.id} className="card pad">
              <div className="goal-top">
                <h2 style={{ margin: 0 }}>{goal.name}</h2>
                <strong>
                  {progress.current} / {progress.target}
                </strong>
              </div>
              <Bar value={progress.current} max={progress.target} hot={progress.current > 0} />
              <p className="muted">{goal.howItUpdates}</p>
              {linked ? (
                <div className="pillar-pills">
                  {linked.byPillar.map((item) => (
                    <span key={item.pillar} className={`mini ${item.pillar.toLowerCase()}`}>
                      {item.pillar} {item.count}/{item.target}
                    </span>
                  ))}
                </div>
              ) : null}
              {goal.kind === "substack_issues" ? (
                <p className="muted">A&amp;A essays with a publish date this month: {essays.length}. That hint is not the goal count.</p>
              ) : null}
              <form action={asFormAction(updateGoal)} className="toolbar">
                <input type="hidden" name="id" value={goal.id} />
                <label className="field" style={{ width: 100 }}>
                  <span>Target</span>
                  <input name="target" type="number" defaultValue={goal.target} />
                </label>
                <label className="field" style={{ width: 140 }}>
                  <span>Manual count</span>
                  <input name="manualCount" type="number" defaultValue={goal.manualCount ?? ""} />
                </label>
                <label className="field" style={{ width: 160 }}>
                  <span>Due</span>
                  <input name="due" type="date" defaultValue={goal.due ?? ""} />
                </label>
                <label className="field" style={{ flex: 1, minWidth: 220 }}>
                  <span>Note</span>
                  <input name="note" defaultValue={goal.note} />
                </label>
                {goal.kind !== "linkedin_posts" ? (
                  <label className="checkline">
                    <input type="checkbox" name="useManual" defaultChecked={goal.useManual} />
                    Use manual count
                  </label>
                ) : null}
                <button className="btn" type="submit">
                  Save goal
                </button>
              </form>
            </article>
          );
        })}
      </div>

      <div className="section-head">
        <h2>Inquiries</h2>
      </div>
      <form action={asFormAction(saveInquiry)} className="card pad toolbar">
        <label className="field">
          <span>Who</span>
          <input name="name" required placeholder="Name or organization" />
        </label>
        <label className="field">
          <span>Kind</span>
          <select name="kind" defaultValue="speaking">
            <option value="speaking">Speaking</option>
            <option value="advisory">Advisory</option>
          </select>
        </label>
        <label className="field">
          <span>Status</span>
          <select name="status" defaultValue="new">
            <option value="new">New</option>
            <option value="talking">Talking</option>
            <option value="booked">Booked</option>
            <option value="passed">Passed</option>
          </select>
        </label>
        <label className="field">
          <span>Date</span>
          <input name="date" type="date" />
        </label>
        <label className="field" style={{ flex: 1, minWidth: 200 }}>
          <span>Notes</span>
          <input name="notes" />
        </label>
        <button className="btn primary" type="submit">
          Add inquiry
        </button>
      </form>
      <div className="table-wrap" style={{ marginTop: 12 }}>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Name</th>
              <th>Kind</th>
              <th>Status</th>
              <th>Notes</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {db.inquiries.length === 0 ? (
              <tr>
                <td colSpan={6} className="muted">
                  No inquiries logged. The north star is 2 by Q2 2027.
                </td>
              </tr>
            ) : (
              db.inquiries.map((inquiry) => (
                <tr key={inquiry.id}>
                  <td>{inquiry.date}</td>
                  <td>{inquiry.name}</td>
                  <td>{inquiry.kind}</td>
                  <td>{inquiry.status}</td>
                  <td>{inquiry.notes}</td>
                  <td>
                    <form action={asFormAction(deleteInquiry)}>
                      <input type="hidden" name="id" value={inquiry.id} />
                      <button className="btn" type="submit">
                        Remove
                      </button>
                    </form>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
