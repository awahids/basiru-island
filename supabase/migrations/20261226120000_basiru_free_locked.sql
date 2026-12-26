-- A player may write their own island, but not mark their own account as `free`: that stays with the SQL editor.
revoke insert, update on public.basiru_saves from authenticated;
grant insert (data), update (data, rev) on public.basiru_saves to authenticated;
