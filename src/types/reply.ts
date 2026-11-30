import type { ReactionKey } from "@/lib/reactions";

export interface Reply {
  id: string;
  noteId: string;
  author: string;
  text: string;
  reaction: ReactionKey;
  createdAt: string;
}

export type ReplyDraft = Pick<Reply, "noteId" | "author" | "text" | "reaction">;
