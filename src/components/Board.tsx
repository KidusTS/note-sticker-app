"use client";

import { useRef, type RefObject } from "react";
import StickyNote from "@/components/StickyNote";
import { BOARD_HEIGHT, BOARD_WIDTH } from "@/lib/board";
import type { Note } from "@/types/note";

interface BoardProps {
  notes: Note[];
  viewportRef: RefObject<HTMLDivElement | null>;
  highlightId: string | null;
  /** The note whose thread is unfolded, if any. */
  openNoteId?: string | null;
  onMove: (id: string, x: number, y: number) => void;
  onDelete: (id: string) => void;
  onToggleThread?: (id: string) => void;
  /** A tap on empty wall (not a pan). */
  onBackgroundTap?: () => void;
}

/** A pannable cork wall. Touch pans natively; the mouse can grab the background. */
export default function Board({
  notes,
  viewportRef,
  highlightId,
  openNoteId = null,
  onMove,
  onDelete,
  onToggleThread,
  onBackgroundTap,
}: BoardProps) {
  const pan = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
    moved: boolean;
  } | null>(null);

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const viewport = viewportRef.current;
    if (!viewport || e.button !== 0) return;
    // Notes and their threads handle their own pointer events.
    if ((e.target as HTMLElement).closest(".note-anchor")) return;
    if (e.pointerType !== "mouse") {
      // Touch pans natively; just remember a plain tap so it can close a thread.
      pan.current = { x: e.clientX, y: e.clientY, left: 0, top: 0, moved: false };
      return;
    }

    viewport.setPointerCapture(e.pointerId);
    viewport.style.cursor = "grabbing";
    pan.current = {
      x: e.clientX,
      y: e.clientY,
      left: viewport.scrollLeft,
      top: viewport.scrollTop,
      moved: false,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const viewport = viewportRef.current;
    if (!pan.current || !viewport) return;
    if (Math.hypot(e.clientX - pan.current.x, e.clientY - pan.current.y) > 4) {
      pan.current.moved = true;
    }
    if (e.pointerType !== "mouse") return;
    viewport.scrollLeft = pan.current.left - (e.clientX - pan.current.x);
    viewport.scrollTop = pan.current.top - (e.clientY - pan.current.y);
  }

  function handlePointerEnd(e: React.PointerEvent<HTMLDivElement>) {
    const wasTap = pan.current && !pan.current.moved && e.type === "pointerup";
    pan.current = null;
    if (viewportRef.current) viewportRef.current.style.cursor = "";
    if (wasTap) onBackgroundTap?.();
  }

  // Newest first in state; render oldest first so the newest sits on top.
  const ordered = [...notes].reverse();

  return (
    <div
      ref={viewportRef}
      className="board-viewport absolute inset-0 overflow-auto"
      style={{ cursor: "grab" }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
    >
      <div
        className="board-surface relative"
        style={{
          width: BOARD_WIDTH,
          height: BOARD_HEIGHT,
          minWidth: "100%",
          minHeight: "100%",
        }}
      >
        {ordered.map((note) => (
          <StickyNote
            key={note.id}
            note={note}
            highlighted={note.id === highlightId}
            open={note.id === openNoteId}
            onMove={onMove}
            onDelete={onDelete}
            onToggleThread={onToggleThread}
          />
        ))}
      </div>
    </div>
  );
}
