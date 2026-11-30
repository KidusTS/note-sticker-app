"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  REPLY_LIMIT,
  fetchReplies,
  insertReply,
  removeReply,
  subscribeToReplies,
} from "@/lib/replies-api";
import type { Reply, ReplyDraft } from "@/types/reply";

const COOLDOWN_MS = 5000;
/** Per browser tab, shared by every thread, and separate from the note cooldown. */
let lastReplyAt = 0;

const errorMessage = (err: unknown, fallback: string) =>
  err instanceof Error && err.message ? err.message : fallback;

const byAge = (a: Reply, b: Reply) => a.createdAt.localeCompare(b.createdAt);

/** One note's thread: loads it, keeps it live while open, and exposes optimistic actions. */
export function useReplies(noteId: string) {
  const [replies, setReplies] = useState<Reply[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setReplies(await fetchReplies(noteId));
      setError(null);
    } catch (err) {
      setError(errorMessage(err, "Couldn't load the replies."));
    } finally {
      setLoading(false);
    }
  }, [noteId]);

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    const connect = () => {
      unsubscribe?.();
      unsubscribe = subscribeToReplies(noteId, {
        onInsert: (reply) =>
          setReplies((prev) =>
            prev.some((r) => r.id === reply.id)
              ? prev
              : [...prev, reply].sort(byAge).slice(0, REPLY_LIMIT),
          ),
        onDelete: (id) => setReplies((prev) => prev.filter((r) => r.id !== id)),
      });
    };

    void load();
    connect();

    // Same story as the wall: phones kill the socket in the background.
    const resume = () => {
      if (document.visibilityState === "hidden") return;
      void load();
      connect();
    };
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", resume);

    return () => {
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", resume);
      unsubscribe?.();
    };
  }, [noteId, load]);

  const addReply = useCallback(async (draft: ReplyDraft) => {
    const wait = COOLDOWN_MS - (Date.now() - lastReplyAt);
    if (wait > 0) {
      throw new Error(
        `Easy there — you can reply again in ${Math.ceil(wait / 1000)}s.`,
      );
    }
    const reply = await insertReply(draft).catch((err) => {
      throw new Error(errorMessage(err, "Couldn't post your reply."));
    });
    lastReplyAt = Date.now();
    setReplies((prev) =>
      prev.some((r) => r.id === reply.id) ? prev : [...prev, reply].sort(byAge),
    );
    return reply;
  }, []);

  const repliesRef = useRef(replies);
  useEffect(() => {
    repliesRef.current = replies;
  }, [replies]);

  const deleteReply = useCallback(async (id: string) => {
    const before = repliesRef.current;
    setReplies((prev) => prev.filter((r) => r.id !== id));
    try {
      await removeReply(id);
    } catch (err) {
      setReplies(before);
      throw new Error(errorMessage(err, "Couldn't delete that reply."));
    }
  }, []);

  return {
    replies,
    loading,
    error,
    isFull: replies.length >= REPLY_LIMIT,
    reload: load,
    addReply,
    deleteReply,
  };
}
