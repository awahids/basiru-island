-- Only for a project that also holds a community app whose `handle_new_user` trigger gives every new account a public profile.
-- Somebody who came to play did not ask for one. When a brand-new account stores its first island, that profile goes again,
-- unless it was already used. The community app itself is not changed.
create function public.basiru_forget_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.profiles p where p.id = new.user_id
    and exists (select 1 from auth.users u where u.id = p.id and u.created_at > now() - interval '10 minutes')
    and not exists (select 1 from public.posts where author_id = p.id)
    and not exists (select 1 from public.comments where author_id = p.id)
    and not exists (select 1 from public.post_likes where user_id = p.id)
    and not exists (select 1 from public.follows where p.id in (follower_id, followee_id))
    and not exists (select 1 from public.group_members where user_id = p.id)
    and not exists (select 1 from public.conversations where p.id in (user_a, user_b))
    and not exists (select 1 from public.bookmarks where user_id = p.id)
    and not exists (select 1 from public.attendance where user_id = p.id)
    and not exists (select 1 from public.poll_votes where user_id = p.id)
    and not exists (select 1 from public.reports where reporter_id = p.id);
  return null;
exception when others then
  -- The island matters more than the tidying up.
  raise warning 'basiru_forget_profile: %', sqlerrm;
  return null;
end $$;
revoke all on function public.basiru_forget_profile() from public, anon, authenticated;
create trigger basiru_forget_profile after insert on public.basiru_saves for each row execute function public.basiru_forget_profile();
