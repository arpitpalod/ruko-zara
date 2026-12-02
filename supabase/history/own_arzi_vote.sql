-- Applied to live 2 Dec 2026, 17:40 IST (Arpit confirmed).
-- 2 Dec 2026 (Arpit): askers can vote on their own arzi, and the vote counts like anyone's
-- (he chose "count it" over "show it to them only"). Same rule as before otherwise: your own vote,
-- open arzi, not hidden. Only the "not your own arzi" condition is dropped.
drop policy if exists "votes insert" on public.votes;
create policy "votes insert" on public.votes for insert to authenticated
  with check (
    user_id = auth.uid() and exists (
      select 1 from public.requests r
      where r.id = request_id and r.closes_at > now() and not r.hidden)
  );
