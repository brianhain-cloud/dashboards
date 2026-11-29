/**
 * Drafts and ideas only.
 *
 * Every Buffer mutation in this app passes through assertDraftOnly.
 * createPost is allowed only when saveToDraft is exactly true, no dueAt is set,
 * and mode is the value Buffer's own draft example requires (addToQueue).
 * Buffer documents that saveToDraft stores status "draft" and does not publish.
 * shareNow, shareNext, customScheduled, publishPostNow, and editPost are refused.
 */

export class DraftOnlyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DraftOnlyError";
  }
}

const BLOCKED_IN_QUERY = ["publishPostNow", "shareNow", "shareNext", "customScheduled", "movePostInQueue", "editPost", "publishPost"];

export function assertDraftOnly(query: string, variables?: unknown): void {
  for (const word of BLOCKED_IN_QUERY) {
    if (query.includes(word)) {
      throw new DraftOnlyError(`Blocked Buffer operation "${word}". This app only creates drafts and ideas.`);
    }
  }
  const isMutation = /\bmutation\b/.test(query);
  if (!isMutation) return;

  const createsPost = /\bcreatePost\b/.test(query);
  const createsIdea = /\bcreateIdea\b/.test(query);
  if (!createsPost && !createsIdea) {
    throw new DraftOnlyError("Only createPost (as a draft) and createIdea mutations are allowed.");
  }
  if (createsPost) assertDraftInput(variables);
}

function assertDraftInput(variables: unknown): void {
  const input = (variables as { input?: Record<string, unknown> } | undefined)?.input;
  if (!input) throw new DraftOnlyError("createPost is missing its input.");
  if (input.saveToDraft !== true) {
    throw new DraftOnlyError("createPost must set saveToDraft: true. Refusing to queue or publish.");
  }
  if (input.mode !== "addToQueue") {
    throw new DraftOnlyError("Refusing createPost. Drafts use Buffer's required draft mode only.");
  }
  if (input.dueAt != null) {
    throw new DraftOnlyError("Refusing to set dueAt. That would schedule the post.");
  }
  if (input.needsApproval) {
    throw new DraftOnlyError("Refusing to submit a post for approval.");
  }
}
