import { cache } from "react";
import { loadDb } from "./store";

export const getDb = cache(loadDb);
