import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { isAuthed } from "@/lib/auth";
import { isBufferConfigured } from "@/lib/config";
import { getDb } from "@/lib/get-db";

export const dynamic = "force-dynamic";

export default async function MainLayout({ children }: { children: React.ReactNode }) {
  if (!(await isAuthed())) redirect("/login");
  const db = await getDb();
  const last = db.syncRuns[0];
  return (
    <Suspense>
      <Shell
        owner={db.settings.ownerName}
        dataset={db.dataset}
        bufferConfigured={isBufferConfigured()}
        syncLabel={last ? last.message : "Not synced with Buffer yet"}
        formats={db.formats.map((format) => ({ id: format.id, name: format.name }))}
        posts={db.posts.map((post) => ({ id: post.id, title: post.title, status: post.status }))}
      >
        {children}
      </Shell>
    </Suspense>
  );
}
