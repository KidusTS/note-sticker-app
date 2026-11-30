import { supabase } from "@/lib/supabase";
import { DEFAULT_REACTION, isReactionKey } from "@/lib/reactions";
import type { Reply, ReplyDraft } from "@/types/reply";

export const REPLY_LIMIT = 100;

interface ReplyRow {
  id: string;
  note_id: string;
  author: string;
  text: string;
  reaction: string;
  created_at: string;
}

function toReply(row: ReplyRow): Reply {
  return {
    id: row.id,
    noteId: row.note_id,
    author: row.author,
    text: row.text,
    // Keep the raw key if unknown; the UI falls back to a neutral avatar.
    reaction: (isReactionKey(row.reaction)
      ? row.reaction
      : row.reaction || DEFAULT_REACTION) as Reply["reaction"],
    createdAt: row.created_at,
  };
}

function client() {
  if (!supabase) throw new Error("The wall isn't connected to a database yet.");
  return supabase;
}

function fail(error: { message: string }): never {
  throw new Error(error.message);
}

export async function fetchReplies(noteId: string): Promise<Reply[]> {
  const { data, error } = await client()
    .from("replies")
    .select("*")
    .eq("note_id", noteId)
    .order("created_at", { ascending: true })
    .limit(REPLY_LIMIT);
  if (error) fail(error);
  return (data as ReplyRow[]).map(toReply);
}

export async function insertReply(draft: ReplyDraft): Promise<Reply> {
  const { data, error } = await client()
    .from("replies")
    .insert({
      note_id: draft.noteId,
      author: draft.author,
      text: draft.text,
      reaction: draft.reaction,
    })
    .select()
    .single();
  if (error) fail(error);
  return toReply(data as ReplyRow);
}

export async function removeReply(id: string) {
  const { error } = await client().from("replies").delete().eq("id", id);
  if (error) fail(error);
}

interface Handlers {
  onInsert: (reply: Reply) => void;
  onDelete: (id: string) => void;
}

/**
 * Live changes for one thread. Realtime can't filter DELETE events, so those
 * arrive for every reply and the caller ignores ids it doesn't have.
 */
export function subscribeToReplies(
  noteId: string,
  handlers: Handlers,
): () => void {
  const db = client();
  const channel = db
    .channel(`replies-${noteId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "replies",
        filter: `note_id=eq.${noteId}`,
      },
      (payload) => handlers.onInsert(toReply(payload.new as ReplyRow)),
    )
    .on(
      "postgres_changes",
      { event: "DELETE", schema: "public", table: "replies" },
      (payload) => handlers.onDelete((payload.old as { id: string }).id),
    )
    .subscribe();

  return () => {
    db.removeChannel(channel);
  };
}
