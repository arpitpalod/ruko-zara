-- Our own event log (Arpit's OK, 30 Nov): where people leave between opening the app and posting.
-- First-party only: no third-party script, no cookies, no IP addresses, no typed text. The app sends a few
-- fixed event names with small fixed details (language, source, which field, error code...).
-- * private.events: one row per event. Not reachable through the API; read with SQL (daily report).
-- * public.track(visitor, session, events): the only way in. Open to everyone (the first screens come
--   before any account). Only known event names; small details; at most 25 events a call, 60 a minute
--   per phone, 100,000 a day in all. Anything else is dropped silently: tracking never breaks the app.
-- * Kept 60 days (pg_cron job in supabase/live-only/events_cleanup_cron.sql).
-- * private.event_funnel / private.event_sources: the numbers for the daily report.
-- * Deleting an account deletes its events (trigger on auth.users; repeated in supabase/ci/after_copy.sql).
-- Live 30 Nov 2026, 23:32 IST (Arpit approved). Cleanup: pg_cron job 6 'events-cleanup'.

create table if not exists private.events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  visitor text not null,            -- random id kept on the phone (not the account)
  session text not null,            -- random id per app open
  user_id uuid,                     -- the account, once there is one (guests too)
  name text not null,
  props jsonb not null default '{}'::jsonb
);
create index if not exists events_at on private.events (at);
create index if not exists events_visitor_at on private.events (visitor, at);
create index if not exists events_name_at on private.events (name, at);
create index if not exists events_user on private.events (user_id) where user_id is not null; -- deleting an account

create table if not exists private.event_days (
  day date primary key,
  n integer not null default 0
);

create or replace function public.track(visitor text, session text, events jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  allowed constant text[] := array[
    'app_open', 'language_picked', 'interests_done', 'interests_skipped', 'feed_seen',
    'vote_open', 'vote_cast', 'guest_limit', 'next_card', 'nudge_ask',
    'login_open', 'login_method', 'login_done',
    'new_open', 'new_field', 'post_sent', 'post_failed', 'share_tap'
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

-- New visitors in a period, and how many of them reached each step (any time after, within the period).
create or replace function private.event_funnel(since timestamptz, until timestamptz default now())
returns table (step integer, event text, visitors bigint)
language sql stable set search_path = '' as $$
  with new_visitors as (
    select distinct visitor from private.events
     where name = 'app_open' and props->>'returning' = 'false' and at >= since and at < until
  ), steps(step, event, field) as (
    values (1, 'app_open', null), (2, 'language_picked', null), (3, 'feed_seen', null),
           (4, 'vote_open', null), (5, 'vote_cast', null), (6, 'login_open', null), (7, 'login_done', null),
           (8, 'new_open', null), (9, 'new_field', 'item'), (10, 'post_sent', null)
  )
  select s.step, coalesce(s.field, s.event), count(distinct e.visitor)
    from steps s
    left join private.events e
      on e.name = s.event and e.at >= since and e.at < until
     and (s.field is null or e.props->>'field' = s.field)
     and e.visitor in (select visitor from new_visitors)
   group by s.step, s.event, s.field
   order by s.step
$$;

-- Where new visitors came from, and how far each source got.
create or replace function private.event_sources(since timestamptz, until timestamptz default now())
returns table (src text, visitors bigint, voted bigint, opened_new bigint, posted bigint)
language sql stable set search_path = '' as $$
  with firsts as (
    select distinct on (visitor) visitor, coalesce(nullif(props->>'src', ''), 'none') as src
      from private.events
     where name = 'app_open' and props->>'returning' = 'false' and at >= since and at < until
     order by visitor, at
  )
  select f.src, count(*),
         count(*) filter (where exists (select 1 from private.events e where e.visitor = f.visitor and e.name = 'vote_cast' and e.at >= since and e.at < until)),
         count(*) filter (where exists (select 1 from private.events e where e.visitor = f.visitor and e.name = 'new_open' and e.at >= since and e.at < until)),
         count(*) filter (where exists (select 1 from private.events e where e.visitor = f.visitor and e.name = 'post_sent' and e.at >= since and e.at < until))
    from firsts f
   group by f.src
   order by 2 desc
$$;
revoke all on function private.event_funnel(timestamptz, timestamptz) from public;
revoke all on function private.event_sources(timestamptz, timestamptz) from public;

-- Deleting an account (in the app, or the 30-day cleanup of empty guests) deletes its events too.
create or replace function private.forget_events() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.events where user_id = old.id;
  return old;
end $$;
revoke all on function private.forget_events() from public;
drop trigger if exists forget_events on auth.users;
create trigger forget_events after delete on auth.users for each row execute function private.forget_events();
