/** localStorage that never throws (private mode, blocked storage, SSR). */
export function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

/** The name people sign with; shared by the note and reply forms. */
export const AUTHOR_KEY = "note-stickers:author";
