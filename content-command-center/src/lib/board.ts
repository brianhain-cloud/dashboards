import type { Post } from "./types";

export const IDEA_COLUMNS = [
  { id: "unassigned", label: "Unassigned" },
  { id: "todo", label: "To do" },
  { id: "progress", label: "In progress" },
  { id: "done", label: "Done" },
] as const;

export type IdeaColumn = (typeof IDEA_COLUMNS)[number]["id"];

export function ideaColumn(post: Post): IdeaColumn {
  if (post.boardColumn === "unassigned" || post.boardColumn === "todo" || post.boardColumn === "progress" || post.boardColumn === "done") {
    return post.boardColumn;
  }
  if (post.date) return "todo";
  return "unassigned";
}
