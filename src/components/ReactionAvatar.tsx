import type { CSSProperties } from "react";
import { getReaction } from "@/lib/reactions";

interface ReactionAvatarProps {
  reaction: string;
  size?: string;
}

/** The reaction as a round avatar, standing in for a profile picture. */
export default function ReactionAvatar({
  reaction,
  size = "2.25rem",
}: ReactionAvatarProps) {
  const { emoji, label, hue } = getReaction(reaction);
  return (
    <span
      className="avatar"
      role="img"
      aria-label={label}
      style={{ "--hue": hue, "--avatar-size": size } as CSSProperties}
    >
      {emoji}
    </span>
  );
}
