import { readFileSync } from "fs";
import path from "path";
import { notionBundleToDb, type NotionBundle } from "./notion";
import type { Database } from "./types";

export function notionDir(): string {
  return path.join(process.cwd(), "data", "notion");
}

export function readNotionBundle(dir = notionDir()): NotionBundle {
  const read = (name: string) => JSON.parse(readFileSync(path.join(dir, name), "utf8")) as unknown;
  return {
    posts: read("posts.json"),
    hooks: read("hooks.json"),
    formats: read("formats.json"),
    goals: read("goals.json"),
    pillarPieces: read("pillar_pieces.json"),
  };
}

export function buildNotionDb(dir = notionDir()): Database {
  return notionBundleToDb(readNotionBundle(dir));
}
