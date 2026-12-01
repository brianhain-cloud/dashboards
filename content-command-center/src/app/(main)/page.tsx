import { HomeScreen } from "@/components/home-screen";
import { getDb } from "@/lib/get-db";
import { goalProgress } from "@/lib/metrics";

export const metadata = { title: "Home" };

export default async function HomePage() {
  const db = await getDb();
  const now = new Date();
  const goal = db.goals.find((item) => item.kind === "linkedin_posts");
  const progress = goal ? goalProgress(db, goal, now) : null;
  const last = db.syncRuns[0];
  return (
    <HomeScreen
      owner={db.settings.ownerName}
      posts={db.posts}
      formats={db.formats}
      goal={progress}
      syncLabel={last ? last.message : "Not synced with Buffer yet"}
    />
  );
}
