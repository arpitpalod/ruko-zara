-- Event log retention (30 Nov): keep 60 days. Scheduled on live 30 Nov (job 6). Live database only (the test copy has no pg_cron).
select cron.schedule(
  'events-cleanup',
  '40 22 * * *',  -- 04:10 IST
  $$delete from private.events where at < now() - interval '60 days';
    delete from private.event_days where day < current_date - 60;$$
);
