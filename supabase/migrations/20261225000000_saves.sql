-- One save per player. Run this once in the Supabase SQL editor, or with `supabase db push`.
create table public.saves (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 2000000),
  -- Goes up by one with every save, so that an older device cannot overwrite a newer one unseen.
  rev integer not null default 1,
  updated_at timestamptz not null default now()
);

create function public.touch_save() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger touch_save before update on public.saves for each row execute function public.touch_save();

-- Players reach their own row and nothing else. Without a login there is nothing to see.
alter table public.saves enable row level security;
revoke all on public.saves from anon, authenticated;
grant select, insert, update, delete on public.saves to authenticated;
create policy "own save" on public.saves for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
