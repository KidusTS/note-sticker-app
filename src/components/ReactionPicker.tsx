"use client";

import { useId } from "react";
import { REACTIONS, getReaction, type ReactionKey } from "@/lib/reactions";

interface ReactionPickerProps {
  value: ReactionKey;
  onChange: (value: ReactionKey) => void;
}

export default function ReactionPicker({ value, onChange }: ReactionPickerProps) {
  const name = useId();

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Reaction</legend>
      <div className="mb-1.5 flex justify-between text-xs font-medium" aria-hidden="true">
        <span>Reaction</span>
        <span className="text-ink-soft">{getReaction(value).label}</span>
      </div>
      <div className="grid grid-cols-6 gap-1.5">
        {REACTIONS.map((r) => (
          <label key={r.key} className="cursor-pointer" title={r.label}>
            <input
              type="radio"
              name={name}
              value={r.key}
              checked={value === r.key}
              onChange={() => onChange(r.key)}
              className="peer sr-only"
            />
            <span
              className="grid aspect-square place-items-center rounded-full border border-transparent bg-bg text-lg
                         transition-transform hover:scale-110 peer-checked:border-ink peer-checked:bg-line
                         peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-accent"
            >
              <span aria-hidden="true">{r.emoji}</span>
              <span className="sr-only">{r.label}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
