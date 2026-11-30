import type { CSSProperties, ReactNode } from "react";
import type { NoteColor } from "@/lib/note-colors";

interface NotePaperProps {
  text: string;
  author: string;
  color: NoteColor;
  /** Extra controls in the footer, beside the author (e.g. the replies button). */
  children?: ReactNode;
}

/** The visual of a sticky note, shared by the wall and the compose preview. */
export default function NotePaper({
  text,
  author,
  color,
  children,
}: NotePaperProps) {
  return (
    <div
      className="paper"
      style={{ "--note": `var(--note-${color})` } as CSSProperties}
    >
      <p className="paper-text">{text}</p>
      <div className="paper-footer">
        <p className="paper-author">— {author}</p>
        {children}
      </div>
    </div>
  );
}
