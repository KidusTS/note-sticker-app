# Plan: replies on notes

Status: **decisions confirmed; implementation not started.**

## Goal

Anyone can reply to a note on the wall. A reply has a **name**, a **text** and a **reaction** chosen from a preset list (happy, confused, sarcastic, …). There are no accounts, so the reaction takes the place of the profile picture. A reply looks like a social-media reply:

```
┌────┐  Name                      2m ago
│ 😏 │  The reply text sits under the
└────┘  name and wraps across lines.
```

Same rules as notes: no login, public, real-time, moderated (English + Amharic), rate-limited.

## Decisions (confirmed)

1. **Deleting replies:** yes, by anyone, with the same two-step delete as notes.
2. **Reply count:** a `reply_count` column on `notes`, kept up to date by a database trigger.
3. **Reactions:** the 12 listed below.
4. **Limits:** reply 1–200 characters, name 2–50, at most 100 replies per note (the form is replaced by "This thread is full" at 100).
5. **Thread UI:** social-media style. The replies badge sits on the note; tapping it unfolds the thread **vertically downward from the note, on the wall itself**, not in a modal or side panel. See "Thread UI" below.

## Reactions

Stored as a key; the emoji and label are client-side only, so adding one never needs a migration.

| key | emoji | label |
|-----|-------|-------|
| `happy` | 😊 | Happy |
| `laughing` | 😂 | Laughing |
| `love` | 😍 | Love |
| `surprised` | 😮 | Surprised |
| `confused` | 😕 | Confused |
| `sarcastic` | 😏 | Sarcastic |
| `eyeroll` | 🙄 | Eye-roll |
| `thinking` | 🤔 | Thinking |
| `sad` | 😢 | Sad |
| `angry` | 😠 | Angry |
| `celebrate` | 🥳 | Celebrating |
| `applause` | 👏 | Applause |

The avatar is the emoji on a coloured circle, with the colour derived from the key so each reaction is recognisable at a glance.

Unknown keys (a reaction removed later, or bad data) fall back to a neutral 💬 avatar rather than crashing.

## Database (Supabase)

New file `supabase/migrations/002_replies.sql`, also folded into `supabase/schema.sql` for fresh installs.

```sql
create table public.replies (
  id         uuid primary key default gen_random_uuid(),
  note_id    uuid not null references public.notes(id) on delete cascade,
  author     text not null check (char_length(author) between 1 and 50),
  text       text not null check (char_length(text) between 1 and 200),
  reaction   text not null default 'happy',
  created_at timestamptz not null default now()
);
create index replies_note_created_idx on public.replies (note_id, created_at);

alter table public.notes add column reply_count integer not null default 0;
-- trigger on insert/delete of replies to keep notes.reply_count in sync
-- RLS: select + insert + delete for anon (no update; replies are not editable)
-- alter publication supabase_realtime add table public.replies;
```

Notes:

- `on delete cascade` means deleting a note removes its replies.
- The trigger function is `security definer` with a fixed `search_path`.
- The migration is purely additive, so the old app keeps working if the SQL is run before the deploy. **Run the SQL first, then deploy.**
- Realtime `DELETE` events only carry the primary key by default. That is enough here: we filter by id on the client.

## Code changes

Follows the existing layering (`lib` → `hooks` → `components` → `page`).

**Types and constants**

- `src/lib/reactions.ts`: the table above, plus `normalizeReaction()` for the fallback.
- `src/types/reply.ts`: `Reply`, `ReplyDraft`.
- `src/types/note.ts`: add `replyCount: number`.

**Data layer**

- `src/lib/replies-api.ts`: `fetchReplies(noteId)`, `insertReply`, `removeReply`, and `subscribeToReplies(noteId, handlers)` using a `note_id=eq.<id>` filter so a viewer only receives the open thread's traffic.
- `src/lib/notes-api.ts`: map `reply_count` ↔ `replyCount`.
- `src/hooks/useNotes.ts`: realtime note UPDATEs keep a local x/y while a move is being saved, so a count change can't snap a note you're holding.
- `src/hooks/useReplies.ts`: loads the open thread, subscribes while open, deduplicates by id, and provides `addReply` / `deleteReply`. The thread closes with a toast if its note is deleted.

**Validation and moderation**

- `src/lib/validation.ts`: reuse the length rules and the lazy profanity check for replies, plus a check that the reaction is in the list.
- The reply cooldown is separate from the note cooldown (5 s each), so replying doesn't block posting.
- Names are never remembered or pre-filled: every note and reply is signed fresh.

**UI**

- `src/components/ReactionPicker.tsx`: radio group of emoji buttons, labelled, keyboard-navigable.
- `src/components/ReplyItem.tsx`: avatar left, name and relative time on one line, text below; a delete control appears on hover or focus (always reachable on touch).
- `src/components/ThreadCard.tsx`: the unfolded thread, rendered directly under its note: the reply list (oldest first), then the form (reaction picker, name, text, counter). Loaded lazily.
- `src/components/StickyNote.tsx`: a `💬 n` badge on the note (also shown as "Reply" with no count when there are none, on hover or focus). Tapping it, or pressing Enter on a focused note, toggles the thread. Existing drag, keyboard-nudge and delete behaviour stay as they are. A drag never toggles the thread, and starting a drag collapses an open one.
- `src/app/page.tsx`: holds `openNoteId` (one thread open at a time); wires toasts for failures.
- `src/app/globals.css`: styles for the badge, avatar colours and the thread card (light and dark).
- Empty thread: "No replies yet. Start the conversation."

### Thread UI

- The card is positioned under the note (`top: 100%`), moves with the note, is the same width as a comfortable reading column (about 20rem, capped to the screen width) and is raised above neighbouring notes while open.
- It grows downward with a max height (about 60% of the viewport). The reply list scrolls inside it, and the form stays pinned at the bottom.
- On open, the wall scrolls just enough to bring the whole card into view, which also handles notes near the bottom or right edge of the screen.
- Esc, tapping the badge again, or tapping empty wall closes it. Focus moves into the card on open and back to the note on close.
- The card is exempt from the "no three-deep stacking" rule, since it is temporary UI rather than a note.
- Honest trade-off: unlike a modal, it can sit over other notes on a busy wall. That is the intended "unfolds on the wall" behaviour, and closing it restores the view.

**Docs**

- README: add the replies feature, the new SQL step and the updated layout.

## Branch and commit plan

Branch `feat/note-replies`, one change per commit, in this order:

1. `docs: add replies plan` (this file)
2. `feat: add replies table, trigger and policies` (SQL + `schema.sql`)
3. `feat: add reaction presets`
4. `feat: add Reply types and replyCount on Note`
5. `feat: add replies API with realtime subscription`
6. `refactor: map reply_count in notes API and keep local position on update`
7. `feat: add reply validation`
8. `feat: add useReplies hook`
9. `feat: add ReactionPicker`
10. `feat: add ReplyItem`
11. `feat: add ThreadCard`
12. `feat: add reply badge and thread toggle to sticky notes`
13. `feat: wire open thread state into the page`
14. `style: reply and thread theme (light and dark)`
15. `docs: document replies in README`

Then: open a PR, check the Vercel preview, run Lighthouse again, and merge to `main` after your approval.

## Verification before merge

- `tsc`, `next lint` and `next build` pass.
- Manual checklist, on desktop and a phone-sized window:
  - post a reply, and see it appear in a second browser tab without a refresh
  - the count badge updates live
  - every reaction renders; an unknown key falls back
  - profanity, a 1-character name and a 201-character reply are rejected
  - the 5 s cooldown message appears
  - delete a reply (two-step), then delete a note with replies and confirm its thread disappears
  - keyboard only: open a thread, pick a reaction, submit, close with Esc
  - dark mode
  - dragging a note never toggles its thread, and starting a drag collapses an open one
  - a thread on a note near the bottom or right edge scrolls fully into view
  - opening a second thread closes the first
- Lighthouse: no regression from the current scores (desktop 99/100/100/100, mobile 88/100/100/100).
- The SQL migration is applied to the production Supabase project **before** the merge triggers the deploy.

## Risks and limits

- **No identity:** anyone can delete any reply, and nothing stops impersonating a name. This matches notes, and the plan doesn't try to fix it.
- **Spam:** the cooldown is per browser only, so it's bypassable. Real protection would need a server-side rate limit (an edge function or database policy), which is out of scope.
- **Counts can drift** if someone edits the table by hand; a one-line SQL recount query goes in the migration comments.
- **Bundle size:** `ThreadCard` is loaded lazily to keep first-load JS flat.
- **Busy walls:** an open thread covers whatever is below the note. Only one can be open at a time to limit this.
