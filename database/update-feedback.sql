alter table public.installer_directory_captures add column origin text not null default 'manual_update' check(origin in ('manual_update','browser_import','seed'));
alter table public.installer_directory_captures add column import_fingerprint text unique;
update public.installer_directory_captures set origin='seed' where observed_at='2026-11-20T00:00:00+07:00';
create or replace function public.installer_directory_state() returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
  'sources',coalesce((select jsonb_object_agg(source,jsonb_build_object('rows',rows,'date',(observed_at at time zone 'Asia/Bangkok')::date,'observedAt',observed_at)) from public.installer_directory_sources),'{}'::jsonb),
  'history',jsonb_build_object('version',2,'snapshots',coalesce((select jsonb_agg(jsonb_build_object('week',week_start,'date',(last_observed_at at time zone 'Asia/Bangkok')::date,'firstDate',(first_observed_at at time zone 'Asia/Bangkok')::date,'observedAt',last_observed_at,'openingRows',opening_rows,'rows',rows,'captureCount',capture_count) order by week_start) from public.installer_directory_weeks),'[]'::jsonb)),
  'updates',coalesce((select jsonb_agg(jsonb_build_object('observedAt',q.observed_at,'week',q.week_start,'origin',q.origin,'companies',jsonb_array_length(q.rows),'totalSelections',(select sum((r->>2)::bigint) from jsonb_array_elements(q.rows) r)) order by q.observed_at desc) from (select observed_at,week_start,origin,rows from public.installer_directory_captures order by observed_at desc limit 20) q),'[]'::jsonb)
 );
$$;
revoke all on function public.installer_directory_state() from public,anon,authenticated;
grant execute on function public.installer_directory_state() to service_role;
