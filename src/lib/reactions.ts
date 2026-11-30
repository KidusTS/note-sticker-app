/**
 * Preset reactions. A reply stores only the key, so adding or changing an
 * entry here never needs a database migration.
 */
export const REACTIONS = [
  { key: "happy", emoji: "😊", label: "Happy", hue: 48 },
  { key: "laughing", emoji: "😂", label: "Laughing", hue: 38 },
  { key: "love", emoji: "😍", label: "Love", hue: 340 },
  { key: "surprised", emoji: "😮", label: "Surprised", hue: 190 },
  { key: "confused", emoji: "😕", label: "Confused", hue: 265 },
  { key: "sarcastic", emoji: "😏", label: "Sarcastic", hue: 300 },
  { key: "eyeroll", emoji: "🙄", label: "Eye-roll", hue: 215 },
  { key: "thinking", emoji: "🤔", label: "Thinking", hue: 160 },
  { key: "sad", emoji: "😢", label: "Sad", hue: 225 },
  { key: "angry", emoji: "😠", label: "Angry", hue: 10 },
  { key: "celebrate", emoji: "🥳", label: "Celebrating", hue: 120 },
  { key: "applause", emoji: "👏", label: "Applause", hue: 25 },
] as const;

export type ReactionKey = (typeof REACTIONS)[number]["key"];

export const DEFAULT_REACTION: ReactionKey = "happy";

export function isReactionKey(value: string): value is ReactionKey {
  return REACTIONS.some((r) => r.key === value);
}

const FALLBACK = { key: "unknown", emoji: "💬", label: "Reply", hue: 0 };

/** Never throws: an unknown key (removed reaction, bad data) gets a neutral avatar. */
export function getReaction(key: string) {
  return REACTIONS.find((r) => r.key === key) ?? FALLBACK;
}
