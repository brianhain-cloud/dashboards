import { buildNotionDb } from "../src/lib/seed-data";
import { forceWrite } from "../src/lib/store";

delete process.env.CCC_DATASET;

const db = buildNotionDb();
await forceWrite(db);
const posted = db.posts.filter((post) => post.status === "Posted").length;
console.log(
  `Seeded the Notion export: ${db.posts.length} posts (${posted} posted), ${db.hooks.length} hooks, ${db.formats.length} formats, ${db.goals.length} goals, ${db.sourcePieces.length} source pieces.`,
);
console.log("Sample rows:", db.posts.filter((post) => post.sample).length);
