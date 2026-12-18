create table public.installer_directory_sources (
  source text primary key check (source in ('PEA','MEA')),
  observed_at timestamptz not null,
  rows jsonb not null check (jsonb_typeof(rows)='array')
);
create table public.installer_directory_captures (
  id bigint generated always as identity primary key,
  observed_at timestamptz not null unique,
  week_start date not null,
  rows jsonb not null check (jsonb_typeof(rows)='array')
);
create index installer_directory_captures_week_idx on public.installer_directory_captures (week_start,observed_at);
create table public.installer_directory_weeks (
  week_start date primary key,
  first_observed_at timestamptz not null,
  last_observed_at timestamptz not null,
  opening_rows jsonb not null,
  rows jsonb not null,
  capture_count integer not null default 1
);
alter table public.installer_directory_sources enable row level security;
alter table public.installer_directory_captures enable row level security;
alter table public.installer_directory_weeks enable row level security;
revoke all on public.installer_directory_sources, public.installer_directory_captures, public.installer_directory_weeks from anon,authenticated;
grant all on public.installer_directory_sources, public.installer_directory_captures, public.installer_directory_weeks to service_role;
grant usage,select on sequence public.installer_directory_captures_id_seq to service_role;

create function public.installer_directory_state() returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
  'sources',coalesce((select jsonb_object_agg(source,jsonb_build_object('rows',rows,'date',(observed_at at time zone 'Asia/Bangkok')::date,'observedAt',observed_at)) from public.installer_directory_sources),'{}'::jsonb),
  'history',jsonb_build_object('version',2,'snapshots',coalesce((select jsonb_agg(jsonb_build_object('week',week_start,'date',(last_observed_at at time zone 'Asia/Bangkok')::date,'firstDate',(first_observed_at at time zone 'Asia/Bangkok')::date,'observedAt',last_observed_at,'openingRows',opening_rows,'rows',rows,'captureCount',capture_count) order by week_start) from public.installer_directory_weeks),'[]'::jsonb))
 );
$$;
revoke all on function public.installer_directory_state() from public,anon,authenticated;
grant execute on function public.installer_directory_state() to service_role;

create function public.installer_directory_commit(p_batches jsonb,p_observed_at timestamptz) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare entry record; compact jsonb; w date; d date;
begin
 perform pg_advisory_xact_lock(776405261201);
 if p_batches is null or p_observed_at is null or p_observed_at>now()+interval '5 minutes' or jsonb_typeof(p_batches)<>'object' or p_batches='{}'::jsonb then raise exception 'Invalid capture'; end if;
 if exists(select 1 from jsonb_each(p_batches) e where e.key not in ('MEA','PEA') or jsonb_typeof(e.value)<>'array' or jsonb_array_length(e.value)=0 or jsonb_array_length(e.value)>10000) then raise exception 'Invalid source'; end if;
 -- A slower older request must not overwrite a more recent completed capture.
 if exists(select 1 from public.installer_directory_sources s where p_batches ? s.source and s.observed_at>=p_observed_at) then return public.installer_directory_state(); end if;
 for entry in select * from jsonb_each(p_batches) loop
  if exists(select 1 from jsonb_array_elements(entry.value) r where coalesce(r->>'source','')<>entry.key or coalesce(r->>'taxId','')!~'^\d{13}$' or coalesce(r->>'originalId','')='' or coalesce(r->>'name','')='') then raise exception 'Malformed rows'; end if;
  if (select count(*)<>count(distinct r->>'originalId') from jsonb_array_elements(entry.value) r) then raise exception 'Duplicate provider IDs'; end if;
  insert into public.installer_directory_sources(source,observed_at,rows) values(entry.key,p_observed_at,entry.value)
  on conflict(source) do update set observed_at=excluded.observed_at, rows=excluded.rows;
 end loop;
 if p_batches ? 'PEA' then
  if exists(select 1 from jsonb_array_elements(p_batches->'PEA') r where coalesce(jsonb_typeof(r->'selectionCount'),'null')<>'number' or (r->>'selectionCount')::numeric<0 or (r->>'selectionCount')::numeric<>trunc((r->>'selectionCount')::numeric)) then raise exception 'Missing interest counts'; end if;
  select jsonb_agg(jsonb_build_array(r->>'originalId',r->>'name',(r->>'selectionCount')::integer,r->>'taxId') order by r->>'originalId') into compact from jsonb_array_elements(p_batches->'PEA') r;
  d:=(p_observed_at at time zone 'Asia/Bangkok')::date;
  w:=d-(extract(isodow from d)::integer-1);
  insert into public.installer_directory_captures(observed_at,week_start,rows) values(p_observed_at,w,compact);
  insert into public.installer_directory_weeks(week_start,first_observed_at,last_observed_at,opening_rows,rows,capture_count) values(w,p_observed_at,p_observed_at,compact,compact,1)
  on conflict(week_start) do update set last_observed_at=excluded.last_observed_at,rows=excluded.rows,capture_count=public.installer_directory_weeks.capture_count+1;
 end if;
 return public.installer_directory_state();
end;
$$;
revoke all on function public.installer_directory_commit(jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.installer_directory_commit(jsonb,timestamptz) to service_role;
