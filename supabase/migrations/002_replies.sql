-- Replies on notes. Additive: safe to run before deploying the app version that uses it.
-- Run once in the Supabase SQL editor.

create table if not exists public.replies (
  id          uuid primary key default gen_random_uuid(),
  note_id     uuid not null references public.notes(id) on delete cascade,
  author      text not null check (char_length(author) between 1 and 50),
  text        text not null check (char_length(text) between 1 and 200),
  reaction    text not null default 'happy',
  created_at  timestamptz not null default now()
);

create index if not exists replies_note_created_idx
  on public.replies (note_id, created_at);

-- Denormalised count so the wall can show "💬 n" without loading every reply.
alter table public.notes
  add column if not exists reply_count integer not null default 0;

create or replace function public.sync_reply_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.notes set reply_count = reply_count + 1 where id = new.note_id;
  elsif tg_op = 'DELETE' then
    update public.notes set reply_count = greatest(reply_count - 1, 0) where id = old.note_id;
  end if;
  return null;
end;
$$;

drop trigger if exists replies_sync_count on public.replies;
create trigger replies_sync_count
  after insert or delete on public.replies
  for each row execute function public.sync_reply_count();

-- At most 100 replies per note, enforced on the server.
create or replace function public.enforce_reply_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select reply_count from public.notes where id = new.note_id) >= 100 then
    raise exception 'This thread is full (100 replies).';
  end if;
  return new;
end;
$$;

drop trigger if exists replies_limit on public.replies;
create trigger replies_limit
  before insert on public.replies
  for each row execute function public.enforce_reply_limit();

alter table public.replies enable row level security;

-- Like notes, the thread is public. Replies cannot be edited.
create policy "replies are readable"   on public.replies for select using (true);
create policy "replies can be posted"  on public.replies for insert with check (true);
create policy "replies can be removed" on public.replies for delete using (true);

alter publication supabase_realtime add table public.replies;

-- If counts ever drift (e.g. after manual edits), recount with:
--   update public.notes n set reply_count =
--     (select count(*) from public.replies r where r.note_id = n.id);
