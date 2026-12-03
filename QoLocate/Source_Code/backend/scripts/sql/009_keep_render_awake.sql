-- Keep the Render backend awake (Render free tier).
-- Run manually in the Supabase SQL editor (this repo has no migration tooling).
--
-- Render's free tier spins the service down after 15 minutes without a
-- request, and the next visitor waits ~50 s for a cold start. This pings the
-- lightweight /health route every 10 minutes from Supabase itself (pg_cron
-- schedules it, pg_net sends the request), so the service never idles long
-- enough to sleep.
--
-- Free-tier budget: Render gives 750 instance hours a month per account; one
-- always-on service uses at most 744 (a 31-day month), so it fits as long as
-- this is the only free Render service on the account.
--
-- Check it is running:
--   select status, return_message, start_time
--   from cron.job_run_details order by start_time desc limit 5;
-- Stop it:
--   select cron.unschedule('keep-render-awake');

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Re-running this script replaces the job instead of adding a second one.
select cron.unschedule('keep-render-awake')
where exists (select 1 from cron.job where jobname = 'keep-render-awake');

select cron.schedule(
    'keep-render-awake',
    '*/10 * * * *',
    $$ select net.http_get(
           url := 'https://qolocate.onrender.com/health',
           timeout_milliseconds := 60000
       ) $$
);
