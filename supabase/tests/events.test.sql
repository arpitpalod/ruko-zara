-- Event log (30 Nov): anyone can send known events, nobody can read them through the API, and the limits hold.
\set ON_ERROR_STOP on
begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select * from no_plan();

insert into auth.users (id, aud, role, email, is_anonymous) values
  ('88888888-8888-4888-8888-000000000001', 'authenticated', 'authenticated', 'ev1@example.com', false);
\set U '{"sub":"88888888-8888-4888-8888-000000000001","role":"authenticated","is_anonymous":false}'

-- ── Outsiders (first screens, before any account) ──────────────────────────
set local role anon;
select lives_ok($$select public.track('visitor00001', 'session00001',
  '[{"n":"app_open","p":{"src":"wa","returning":false}},{"n":"language_picked","p":{"lang":"hi"}}]')$$,
  'an outsider can send events');
select lives_ok($$select public.track('visitor00001', 'session00001', '[{"n":"made_up","p":{}},{"n":"feed_seen","p":"text"}]')$$,
  'unknown names and bad details are dropped quietly');
select lives_ok(format($$select public.track('visitor00001', 'session00001', %L)$$,
  jsonb_build_array(jsonb_build_object('n', 'feed_seen', 'p', jsonb_build_object('x', repeat('a', 450))))::text),
  'oversized details are dropped quietly');
select lives_ok($$select public.track('BAD id!', 'session00001', '[{"n":"app_open"}]')$$, 'a bad phone id is dropped quietly');
select lives_ok($$select public.track('visitor00001', 'session00001', '{"n":"app_open"}')$$, 'a non-list is dropped quietly');
select throws_ok($$select count(*) from private.events$$, '42501', null, 'outsiders cannot read events');
reset role;

select is((select count(*) from private.events where visitor = 'visitor00001'), 2::bigint, 'only the two good events were kept');
select is((select user_id from private.events where visitor = 'visitor00001' limit 1), null, 'no account for an outsider');

-- ── Signed in: the account is recorded ────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', :'U', true);
select lives_ok($$select public.track('visitor00002', 'session00002', '[{"n":"vote_cast","p":{"side":"yes","reason":"need"}}]')$$,
  'a signed-in person can send events');
select throws_ok($$select count(*) from private.events$$, '42501', null, 'signed-in people cannot read events');
reset role;
select is((select user_id from private.events where visitor = 'visitor00002'),
  '88888888-8888-4888-8888-000000000001'::uuid, 'the account is kept with the event');

-- ── 4 Dec: the new names are kept, and the practice-card report counts them ──
set local role anon;
select lives_ok($$select public.track('visitor00009', 'session00009', '[
  {"n":"learn_shown","p":{}}, {"n":"learn_done","p":{"how":"drag","side":"yes","reason":true,"demos":2,"secs":9}},
  {"n":"arzi_open","p":{"from":"deck"}}, {"n":"opinion_sent","p":{}}, {"n":"opinion_failed","p":{"code":"abuse"}},
  {"n":"report_sent","p":{"what":"request"}}, {"n":"block_done","p":{}}, {"n":"theme_switch","p":{"to":"dark"}},
  {"n":"tab_open","p":{"tab":"mine"}}, {"n":"decide_answer","p":{"answer":"skipped"}}, {"n":"deck_empty","p":{}},
  {"n":"install_tap","p":{}}, {"n":"update_tap","p":{}}, {"n":"logout","p":{}}, {"n":"account_deleted","p":{}},
  {"n":"vote_cast","p":{"side":"yes","reason":"need_it","via":"drag"}}]')$$, 'the 4 Dec events can be sent');
select throws_ok($$select * from private.event_learn(now() - interval '1 hour')$$, '42501', null,
  'outsiders cannot read the practice-card report');
reset role;
select is((select count(*) from private.events where visitor = 'visitor00009'), 16::bigint, 'all 16 were kept');
select results_eq($$select what, visitors from private.event_learn(now() - interval '1 hour', now() + interval '1 minute') where visitors > 0 order by step$$,
  $$values ('saw the practice card', 1::bigint), ('finished it', 1::bigint), ('finished it by dragging', 1::bigint),
           ('picked a reason on it', 1::bigint), ('then voted', 1::bigint), ('then voted with a reason', 1::bigint)$$,
  'the practice-card report counts each step');

-- ── Limits ─────────────────────────────────────────────────────────────────
set local role anon;
select public.track('visitor00003', 'session00003', (select jsonb_agg('{"n":"feed_seen"}'::jsonb) from generate_series(1, 40)));
reset role;
select is((select count(*) from private.events where visitor = 'visitor00003'), 25::bigint, 'at most 25 events per call');
set local role anon;
select public.track('visitor00003', 'session00003', (select jsonb_agg('{"n":"feed_seen"}'::jsonb) from generate_series(1, 25)));
select public.track('visitor00003', 'session00003', (select jsonb_agg('{"n":"feed_seen"}'::jsonb) from generate_series(1, 25)));
reset role;
select is((select count(*) from private.events where visitor = 'visitor00003'), 60::bigint, 'at most 60 events a minute per phone');

update private.event_days set n = 100000 where day = current_date;
set local role anon;
select public.track('visitor00004', 'session00004', '[{"n":"app_open"}]');
reset role;
select is((select count(*) from private.events where visitor = 'visitor00004'), 0::bigint, 'nothing past 100,000 events a day');

-- ── Deleting the account deletes its events ───────────────────────────────
delete from auth.users where id = '88888888-8888-4888-8888-000000000001';
select is((select count(*) from private.events where user_id = '88888888-8888-4888-8888-000000000001'), 0::bigint,
  'deleting an account deletes its events');

-- ── Report ─────────────────────────────────────────────────────────────────
select is((select visitors from private.event_funnel(now() - interval '1 hour', now() + interval '1 minute') where event = 'language_picked'), 1::bigint,
  'the funnel counts new visitors per step');
select is((select visitors from private.event_sources(now() - interval '1 hour', now() + interval '1 minute') where src = 'wa'), 1::bigint,
  'sources are counted from the first open');

select * from finish();
rollback;
