-- More events (4 Dec 2026, Arpit: "log this and everything you can"): the practice card, arzi page opens,
-- opinions, reports and blocks, dark/light, tabs, "Did you buy it?" answers, an empty deck, app-link and
-- update taps, log out and account deletion. Same rules as before (supabase/history/events.sql): fixed
-- names, small details, never typed text; nobody can read events through the API.

create or replace function public.track(visitor text, session text, events jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  allowed constant text[] := array[
    'app_open', 'language_picked', 'interests_done', 'interests_skipped', 'feed_seen',
    'vote_open', 'vote_cast', 'guest_limit', 'next_card', 'nudge_ask',
    'login_open', 'login_method', 'login_done',
    'new_open', 'new_field', 'post_sent', 'post_failed', 'share_tap',
    -- 4 Dec (Arpit: "log this and everything you can")
    'learn_shown', 'learn_done', 'arzi_open', 'opinion_sent', 'opinion_failed', 'report_sent', 'block_done',
    'theme_switch', 'tab_open', 'decide_answer', 'deck_empty', 'install_tap', 'update_tap', 'logout',
    'account_deleted'
  ];
  e jsonb;
  props jsonb;
  kept integer := 0;
  recent integer;
  today integer;
begin
  if visitor !~ '^[a-z0-9]{8,40}$' or session !~ '^[a-z0-9]{8,40}$'
     or jsonb_typeof(events) is distinct from 'array' then
    return;
  end if;
  select count(*) into recent from private.events ev
   where ev.visitor = track.visitor and ev.at > now() - interval '1 minute';
  select coalesce((select d.n from private.event_days d where d.day = current_date), 0) into today;
  for e in select value from jsonb_array_elements(events) with ordinality as x(value, i) where i <= 25 loop
    exit when recent + kept >= 60 or today + kept >= 100000;
    continue when jsonb_typeof(e) is distinct from 'object' or not (e->>'n' = any (allowed));
    props := coalesce(e->'p', '{}'::jsonb);
    continue when jsonb_typeof(props) is distinct from 'object' or length(props::text) > 400;
    insert into private.events (visitor, session, user_id, name, props)
    values (track.visitor, track.session, auth.uid(), e->>'n', props);
    kept := kept + 1;
  end loop;
  if kept > 0 then
    insert into private.event_days as d (day, n) values (current_date, kept)
    on conflict (day) do update set n = d.n + excluded.n;
  end if;
end $$;
revoke all on function public.track(text, text, jsonb) from public;
grant execute on function public.track(text, text, jsonb) to anon, authenticated, service_role;

-- The practice card: of the people who saw it in a period, how many finished it, how, and how many then voted.
create or replace function private.event_learn(since timestamptz, until timestamptz default now())
returns table (step integer, what text, visitors bigint)
language sql stable set search_path = '' as $$
  with shown as (
    select distinct visitor from private.events where name = 'learn_shown' and at >= since and at < until
  ), done as (
    select visitor, props from private.events
     where name = 'learn_done' and at >= since and at < until and visitor in (select visitor from shown)
  ), voted as (
    select visitor, props from private.events
     where name = 'vote_cast' and at >= since and at < until and visitor in (select visitor from shown)
  )
  select 1, 'saw the practice card', count(*) from shown
  union all select 2, 'finished it', count(distinct visitor) from done
  union all select 3, 'finished it by dragging', count(distinct visitor) from done where props->>'how' = 'drag'
  union all select 4, 'picked a reason on it', count(distinct visitor) from done where props->>'reason' = 'true'
  union all select 5, 'then voted', count(distinct visitor) from voted
  union all select 6, 'then voted with a reason', count(distinct visitor) from voted where props->>'reason' is not null
  order by 1
$$;
revoke all on function private.event_learn(timestamptz, timestamptz) from public;
