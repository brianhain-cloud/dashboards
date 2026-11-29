import { buildSampleDb } from "../src/lib/sample";
import { forceWrite } from "../src/lib/store";

process.env.CCC_DATASET = "sample";
const db = buildSampleDb();
await forceWrite(db);
console.log(`Wrote the sample dataset (${db.posts.length} posts). Every title starts with [Sample].`);
console.log("Run the app with CCC_DATASET=sample to use it. The Notion dataset is untouched.");
