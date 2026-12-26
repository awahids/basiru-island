-- An account marked `free` has coins without end and as many hands as it likes. Set by hand, in the SQL editor.
alter table public.basiru_saves add column free boolean not null default false;
