"use client";

import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import ReactionAvatar from "@/components/ReactionAvatar";
import { timeAgo } from "@/lib/time";
import type { Reply } from "@/types/reply";

interface ReplyItemProps {
  reply: Reply;
  onDelete: (id: string) => void;
}

const CONFIRM_WINDOW = 3000;

/** Social-media style: avatar on the left, name and time on top, text underneath. */
export default function ReplyItem({ reply, onDelete }: ReplyItemProps) {
  const [armed, setArmed] = useState(false);

  // Two-step delete, like notes: the first press arms it, the second confirms.
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), CONFIRM_WINDOW);
    return () => clearTimeout(timer);
  }, [armed]);

  return (
    <li className="flex gap-2.5">
      <ReactionAvatar reaction={reply.reaction} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-semibold">{reply.author}</span>
          <span className="shrink-0 text-xs text-ink-soft">
            {timeAgo(reply.createdAt)}
          </span>
          <button
            type="button"
            onClick={() => (armed ? onDelete(reply.id) : setArmed(true))}
            onBlur={() => setArmed(false)}
            aria-label={
              armed ? "Confirm delete reply" : `Delete reply by ${reply.author}`
            }
            className={`ml-auto inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-full text-xs font-medium
                        ${armed ? "bg-danger px-2.5 text-accent-ink" : "w-7 text-ink-soft hover:bg-line/60"}`}
          >
            <Trash2 size={14} aria-hidden="true" />
            {armed && "Delete?"}
          </button>
        </div>
        <p className="mt-0.5 whitespace-pre-wrap break-words font-hand text-xl leading-[1.1]">
          {reply.text}
        </p>
      </div>
    </li>
  );
}
