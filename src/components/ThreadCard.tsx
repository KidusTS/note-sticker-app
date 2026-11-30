"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Loader2, MessageCirclePlus, Send, X } from "lucide-react";
import ReactionPicker from "@/components/ReactionPicker";
import ReplyItem from "@/components/ReplyItem";
import { useReplies } from "@/hooks/useReplies";
import type { NoteColor } from "@/lib/note-colors";
import { DEFAULT_REACTION, type ReactionKey } from "@/lib/reactions";
import { REPLY_LIMIT } from "@/lib/replies-api";
import { LIMITS, validateReplyDraft } from "@/lib/validation";

interface ThreadCardProps {
  noteId: string;
  /** The note's colour, so the thread is the same paper. */
  color: NoteColor;
  onClose: () => void;
}

const field =
  "w-full rounded-lg border border-line bg-bg px-3 py-2 text-ink placeholder:text-ink-soft/70 " +
  "focus-visible:outline-2 focus-visible:outline-accent";

/** A note's replies and reply form, unfolded straight down from the note. */
export default function ThreadCard({
  noteId,
  color,
  onClose,
}: ThreadCardProps) {
  const {
    replies,
    loading,
    error: loadError,
    isFull,
    reload,
    addReply,
    deleteReply,
  } = useReplies(noteId);

  const cardRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const ids = useId();

  const [author, setAuthor] = useState("");
  const [text, setText] = useState("");
  const [reaction, setReaction] = useState<ReactionKey>(DEFAULT_REACTION);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // The form stays hidden until someone chooses to reply.
  const [composing, setComposing] = useState(false);

  // Esc closes the thread from anywhere, e.g. after deleting a reply has
  // dropped focus back to the page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // On open: take focus (without a jump) and bring the whole card into view.
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    card.focus({ preventScroll: true });
    card.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "smooth",
    });
  }, []);

  useEffect(() => {
    if (!composing) return;
    textRef.current?.focus({ preventScroll: true });
    formRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [composing]);

  // Keep the newest reply in sight.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [replies.length]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const problem = await validateReplyDraft(author, text, reaction);
      if (problem) {
        setError(problem);
        return;
      }
      const name = author.trim();
      await addReply({ noteId, author: name, text: text.trim(), reaction });
      setAuthor("");
      setText("");
      setComposing(false);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : "Couldn't post your reply. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleDelete(id: string) {
    setError(null);
    deleteReply(id).catch((err: Error) => setError(err.message));
  }

  const remaining = LIMITS.replyMax - text.length;

  return (
    <div
      ref={cardRef}
      tabIndex={-1}
      role="region"
      aria-label="Replies"
      className="thread-card"
      style={{ "--note": `var(--note-${color})` } as CSSProperties}
    >
      <div className="flex items-center justify-between px-4 pb-1 pt-3">
        <h3 className="text-sm font-semibold">
          Replies{" "}
          <span className="font-normal text-ink-soft">· {replies.length}</span>
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close replies"
          className="grid size-8 place-items-center rounded-full text-ink-soft hover:bg-line/60"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="px-4 pb-3">
        {loading ? (
          <div className="flex items-center gap-2 py-4 text-sm text-ink-soft">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            Loading replies…
          </div>
        ) : loadError ? (
          <p role="alert" className="py-3 text-sm text-danger">
            {loadError}{" "}
            <button onClick={reload} className="font-medium underline">
              Retry
            </button>
          </p>
        ) : replies.length === 0 ? (
          <p className="py-4 text-sm text-ink-soft">
            No replies yet.
          </p>
        ) : (
          <ul
            ref={listRef}
            className="thread-list space-y-3.5 py-1 pr-1"
            aria-live="polite"
          >
            {replies.map((reply) => (
              <ReplyItem key={reply.id} reply={reply} onDelete={handleDelete} />
            ))}
          </ul>
        )}
      </div>

      {isFull ? (
        <p className="border-t border-line px-4 py-3 text-sm text-ink-soft">
          This thread is full ({REPLY_LIMIT} replies).
        </p>
      ) : !composing ? (
        <div className="border-t border-line p-3">
          <button
            type="button"
            onClick={() => setComposing(true)}
            disabled={loading}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-full border border-line bg-bg text-sm font-semibold
                       transition hover:bg-line/50 active:scale-[0.98] disabled:opacity-50"
          >
            <MessageCirclePlus size={16} aria-hidden="true" />
            {replies.length === 0 ? "Be the first to reply" : "Reply"}
          </button>
        </div>
      ) : (
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="toast-in space-y-2.5 border-t border-line p-4"
        >
          <ReactionPicker value={reaction} onChange={setReaction} />

          <div>
            <label htmlFor={`${ids}-author`} className="sr-only">
              Your name
            </label>
            <input
              id={`${ids}-author`}
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Your name"
              maxLength={LIMITS.authorMax}
              autoComplete="off"
              className={field}
            />
          </div>

          <div>
            <label htmlFor={`${ids}-text`} className="sr-only">
              Your reply
            </label>
            <textarea
              id={`${ids}-text`}
              ref={textRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a reply…"
              rows={2}
              maxLength={LIMITS.replyMax}
              className={`${field} resize-none`}
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-3">
            <span
              className={`text-xs ${remaining < 20 ? "text-danger" : "text-ink-soft"}`}
              aria-live="polite"
            >
              {remaining} left
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setComposing(false);
                  setError(null);
                }}
                className="h-9 rounded-full px-3 text-sm font-medium text-ink-soft hover:bg-line/50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !text.trim() || !author.trim()}
                className="inline-flex h-9 items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-accent-ink
                           transition hover:brightness-110 active:scale-95 disabled:opacity-50 disabled:active:scale-100"
              >
                {submitting ? (
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Send size={16} aria-hidden="true" />
                )}
                Post
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
