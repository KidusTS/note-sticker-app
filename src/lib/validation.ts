import { isReactionKey } from "@/lib/reactions";

export const LIMITS = {
  textMin: 3,
  textMax: 200,
  authorMin: 2,
  authorMax: 50,
  replyMin: 1,
  replyMax: 200,
} as const;

/** Returns a human-readable problem, or null when the draft is fine. */
export async function validateDraft(
  author: string,
  text: string,
): Promise<string | null> {
  const name = author.trim();
  const body = text.trim();

  if (name.length < LIMITS.authorMin) {
    return `Your name needs at least ${LIMITS.authorMin} characters.`;
  }
  if (name.length > LIMITS.authorMax) {
    return `Your name can be at most ${LIMITS.authorMax} characters.`;
  }
  if (body.length < LIMITS.textMin) {
    return `Your note needs at least ${LIMITS.textMin} characters.`;
  }
  if (body.length > LIMITS.textMax) {
    return `Your note can be at most ${LIMITS.textMax} characters.`;
  }

  // Loaded on demand: the word list is the heaviest part of the bundle.
  const { containsProfanity } = await import("@/lib/moderation");
  if (containsProfanity(body) || containsProfanity(name)) {
    return "That contains language we don't allow on the wall. Please reword it.";
  }

  return null;
}

/** Same rules as a note, except replies may be a single character long. */
export async function validateReplyDraft(
  author: string,
  text: string,
  reaction: string,
): Promise<string | null> {
  const name = author.trim();
  const body = text.trim();

  if (!isReactionKey(reaction)) return "Pick a reaction for your reply.";
  if (name.length < LIMITS.authorMin) {
    return `Your name needs at least ${LIMITS.authorMin} characters.`;
  }
  if (name.length > LIMITS.authorMax) {
    return `Your name can be at most ${LIMITS.authorMax} characters.`;
  }
  if (body.length < LIMITS.replyMin) return "Write something to reply with.";
  if (body.length > LIMITS.replyMax) {
    return `Your reply can be at most ${LIMITS.replyMax} characters.`;
  }

  const { containsProfanity } = await import("@/lib/moderation");
  if (containsProfanity(body) || containsProfanity(name)) {
    return "That contains language we don't allow on the wall. Please reword it.";
  }

  return null;
}
