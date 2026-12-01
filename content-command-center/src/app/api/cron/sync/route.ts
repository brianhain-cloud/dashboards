import { createBufferClient } from "@/lib/buffer/client";
import { forceWrite, loadDb } from "@/lib/store";
import { syncFromBuffer } from "@/lib/sync";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization");
  if (!secret || header !== `Bearer ${secret}`) {
    return Response.json({ ok: false, message: "Unauthorized." }, { status: 401 });
  }
  if (!process.env.BUFFER_API_KEY) {
    return Response.json({ ok: false, message: "BUFFER_API_KEY is not set. Nothing was synced." });
  }
  try {
    const client = createBufferClient({ apiKey: process.env.BUFFER_API_KEY });
    const db = await loadDb();
    const summary = await syncFromBuffer(db, client);
    await forceWrite(db);
    return Response.json(summary, { status: summary.ok ? 200 : 502 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sync failed.";
    return Response.json({ ok: false, message }, { status: 502 });
  }
}
