import type { Database } from "./types";
import { mergeNotion, type NotionBundle } from "./notion";
import { applyGenericRows, genericRowsFromRecords, parseCsv } from "./generic-import";

export interface FileImport {
  name: string;
  text: string;
}

export interface ImportSummary {
  ok: boolean;
  message: string;
}

export function importFiles(db: Database, files: FileImport[]): ImportSummary {
  if (!files.length) return { ok: false, message: "Choose at least one CSV or JSON file." };
  const notes: string[] = [];
  const bundle: Partial<NotionBundle> = {};
  const genericRecords: Record<string, unknown>[] = [];

  for (const file of files) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith(".csv")) {
      const records = parseCsv(file.text);
      genericRecords.push(...records);
      notes.push(`${file.name}: ${records.length} CSV rows`);
      continue;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(file.text);
    } catch {
      return { ok: false, message: `${file.name} is not valid JSON.` };
    }
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const record = parsed as Record<string, unknown>;
      if (record.posts || record.hooks || record.formats || record.goals || record.pillar_pieces) {
        if (record.posts) bundle.posts = record.posts;
        if (record.hooks) bundle.hooks = record.hooks;
        if (record.formats) bundle.formats = record.formats;
        if (record.goals) bundle.goals = record.goals;
        if (record.pillar_pieces) bundle.pillarPieces = record.pillar_pieces;
        notes.push(`${file.name}: Notion bundle`);
        continue;
      }
    }
    if (!Array.isArray(parsed)) {
      return { ok: false, message: `${file.name} should be a JSON array or a Notion bundle.` };
    }
    const kind = detectNotionArray(parsed, file.name);
    if (kind === "posts") bundle.posts = mergeArrays(bundle.posts, parsed);
    else if (kind === "hooks") bundle.hooks = mergeArrays(bundle.hooks, parsed);
    else if (kind === "formats") bundle.formats = mergeArrays(bundle.formats, parsed);
    else if (kind === "goals") bundle.goals = mergeArrays(bundle.goals, parsed);
    else if (kind === "pieces") bundle.pillarPieces = mergeArrays(bundle.pillarPieces, parsed);
    else genericRecords.push(...(parsed as Record<string, unknown>[]));
    notes.push(`${file.name}: ${kind === "generic" ? "generic posts" : `Notion ${kind}`} (${parsed.length})`);
  }

  if (bundle.posts || bundle.hooks || bundle.formats || bundle.goals || bundle.pillarPieces) {
    const counts = mergeNotion(db, bundle);
    notes.push(
      `Merged Notion data — posts ${counts.posts}, hooks ${counts.hooks}, formats ${counts.formats}, goals ${counts.goals}, source pieces ${counts.pieces}.`,
    );
  }
  if (genericRecords.length) {
    const { rows, errors } = genericRowsFromRecords(genericRecords);
    const applied = applyGenericRows(db, rows);
    notes.push(`Generic import — created ${applied.created}, updated ${applied.updated}.`);
    if (errors.length) notes.push(errors.slice(0, 5).join(" "));
  }
  return { ok: true, message: notes.join(" ") };
}

type NotionKind = "posts" | "hooks" | "formats" | "goals" | "pieces" | "generic";

function detectNotionArray(rows: unknown[], filename: string): NotionKind {
  const sample = rows.find((row) => row && typeof row === "object") as Record<string, unknown> | undefined;
  if (!sample) return "generic";
  const name = filename.toLowerCase();
  if (name.includes("pillar") || ("target_posts" in sample && "source" in sample && "author" in sample)) return "pieces";
  if (name.includes("hook") || "hook_type" in sample) return "hooks";
  if (name.includes("format") || ("best_for" in sample && "format" in sample && !("draft_text" in sample))) return "formats";
  if (name.includes("goal") || "how_it_updates" in sample || ("goal" in sample && "target" in sample && !("title" in sample))) return "goals";
  if ("notion_id" in sample && ("draft_text" in sample || "reach_impressions" in sample || "buffer_post_id" in sample || "status" in sample)) {
    return "posts";
  }
  if ("title" in sample) return "generic";
  return "generic";
}

function mergeArrays(existing: unknown, extra: unknown[]): unknown[] {
  const left = Array.isArray(existing) ? existing : [];
  return [...left, ...extra];
}
