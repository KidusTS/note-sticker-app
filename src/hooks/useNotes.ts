"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { resolveSpot } from "@/lib/board";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  NOTE_LIMIT,
  fetchNotes,
  insertNote,
  removeNote,
  saveNotePosition,
  subscribeToNotes,
} from "@/lib/notes-api";
import type { Note, NoteDraft } from "@/types/note";

export type ConnectionStatus =
  | "connecting"
  | "live"
  | "offline"
  | "unconfigured";

const errorMessage = (err: unknown, fallback: string) =>
  err instanceof Error && err.message ? err.message : fallback;

/** The shared wall: loads notes, keeps them in sync in real time, and exposes optimistic actions. */
export function useNotes() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [status, setStatus] = useState<ConnectionStatus>(
    isSupabaseConfigured ? "connecting" : "unconfigured",
  );
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [loadError, setLoadError] = useState<string | null>(null);

  const notesRef = useRef(notes);
  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  /** Ids this client is currently saving, so stale echoes don't fight local state. */
  const saving = useRef(new Set<string>());
  const hasBeenOffline = useRef(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setNotes(await fetchNotes());
    } catch (err) {
      setLoadError(errorMessage(err, "Couldn't load the wall."));
    } finally {
      setLoading(false);
    }
  }, []);

  const statusRef = useRef(status);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const unsubscribe = useRef<(() => void) | null>(null);
  /** Lets us ignore callbacks from a channel we've already replaced. */
  const generation = useRef(0);

  const disconnect = useCallback(() => {
    generation.current++;
    unsubscribe.current?.();
    unsubscribe.current = null;
  }, []);

  /** (Re)opens the realtime channel, dropping any previous one. */
  const connect = useCallback(() => {
    disconnect();
    const gen = generation.current;
    if (statusRef.current !== "live") setStatus("connecting");

    unsubscribe.current = subscribeToNotes({
      onInsert: (note) =>
        setNotes((prev) =>
          prev.some((n) => n.id === note.id)
            ? prev
            : [note, ...prev].slice(0, NOTE_LIMIT),
        ),
      onUpdate: (note) => {
        // While we're saving a move, keep our x/y but still take the new reply count.
        const mine = saving.current.has(note.id);
        setNotes((prev) =>
          prev.map((n) =>
            n.id !== note.id
              ? n
              : mine
                ? { ...n, replyCount: note.replyCount }
                : note,
          ),
        );
      },
      onDelete: (id) => setNotes((prev) => prev.filter((n) => n.id !== id)),
      onState: (state) => {
        if (gen !== generation.current) return;
        setStatus(state);
        if (state === "offline") hasBeenOffline.current = true;
        // Anything could have changed while we were away.
        if (state === "live" && hasBeenOffline.current) {
          hasBeenOffline.current = false;
          void load();
        }
      },
    });
  }, [load, disconnect]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    void load();
    connect();

    // Phones suspend the page (and kill its websocket) when you switch apps.
    // When it comes back, refresh the data and re-open the channel.
    let hiddenAt = 0;
    const resume = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      if (hiddenAt && Date.now() - hiddenAt < 3000) return;
      hiddenAt = 0;
      void load();
      connect();
    };
    const back = () => {
      void load();
      connect();
    };

    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", back);
    window.addEventListener("pageshow", resume);
    return () => {
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", back);
      window.removeEventListener("pageshow", resume);
      disconnect();
    };
  }, [load, connect, disconnect]);

  /** The "Retry" button: refetch *and* reconnect, since either may be what failed. */
  const reload = useCallback(() => {
    setLoading(true);
    void load();
    connect();
  }, [load, connect]);

  const addNote = useCallback(async (draft: NoteDraft) => {
    const note = await insertNote(draft);
    setNotes((prev) =>
      prev.some((n) => n.id === note.id)
        ? prev
        : [note, ...prev].slice(0, NOTE_LIMIT),
    );
    return note;
  }, []);

  const moveNote = useCallback(async (id: string, wantedX: number, wantedY: number) => {
    const before = notesRef.current.find((n) => n.id === id);
    // Dropping onto two stacked notes nudges the note to the nearest legal spot.
    const others = notesRef.current.filter((n) => n.id !== id);
    const spot = resolveSpot(others, wantedX, wantedY);
    const x = Math.round(spot.x);
    const y = Math.round(spot.y);
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, x, y } : n)));
    saving.current.add(id);
    try {
      await saveNotePosition(id, x, y);
    } catch (err) {
      if (before) {
        setNotes((prev) =>
          prev.map((n) =>
            n.id === id ? { ...n, x: before.x, y: before.y } : n,
          ),
        );
      }
      throw new Error(errorMessage(err, "Couldn't save the new position."));
    } finally {
      saving.current.delete(id);
    }
  }, []);

  const deleteNote = useCallback(async (id: string) => {
    const before = notesRef.current;
    setNotes((prev) => prev.filter((n) => n.id !== id));
    try {
      await removeNote(id);
    } catch (err) {
      setNotes(before);
      throw new Error(errorMessage(err, "Couldn't delete that note."));
    }
  }, []);

  return {
    notes,
    status,
    loading,
    loadError,
    reload,
    addNote,
    moveNote,
    deleteNote,
  };
}
