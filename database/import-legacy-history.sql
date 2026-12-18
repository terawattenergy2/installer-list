create function public.installer_directory_import_legacy(p_snapshots jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare s jsonb; compact jsonb; d date; w date; observed timestamptz; fingerprint text; imported integer:=0; skipped integer:=0;
begin
 perform pg_advisory_xact_lock(776405261201);
 if jsonb_typeof(p_snapshots)<>'array' or jsonb_array_length(p_snapshots)>520 then raise exception 'Invalid history'; end if;
 for s in select value from jsonb_array_elements(p_snapshots) order by value->>'date' loop
  d:=(s->>'date')::date;
  if d is null or d>(now() at time zone 'Asia/Bangkok')::date or coalesce(jsonb_typeof(s->'rows'),'null')<>'array' or jsonb_array_length(s->'rows') not between 1 and 10000 then raise exception 'Invalid snapshot'; end if;
  if exists(select 1 from jsonb_array_elements(s->'rows') r where jsonb_array_length(r)<>4 or coalesce(jsonb_typeof(r->0),'null')<>'string' or length(r->>0) not between 1 and 120 or coalesce(jsonb_typeof(r->1),'null')<>'string' or coalesce(jsonb_typeof(r->2),'null')<>'number' or (r->>2)::numeric<0 or (r->>2)::numeric<>trunc((r->>2)::numeric) or coalesce(r->>3,'')!~'^\d{13}$') then raise exception 'Malformed snapshot rows'; end if;
  if (select count(*)<>count(distinct r->>0) from jsonb_array_elements(s->'rows') r) then raise exception 'Duplicate IDs'; end if;
  select jsonb_agg(r order by r->>0) into compact from jsonb_array_elements(s->'rows') r;
  fingerprint:=md5(d::text||':'||compact::text);
  if exists(select 1 from public.installer_directory_captures c where c.import_fingerprint=fingerprint or ((c.observed_at at time zone 'Asia/Bangkok')::date=d and c.rows=compact)) then skipped:=skipped+1; continue; end if;
  w:=d-(extract(isodow from d)::integer-1);
  observed:=d::timestamp at time zone 'Asia/Bangkok';
  -- Imported legacy snapshots contain a day, not an exact time. The UI labels these as time unknown.
  while exists(select 1 from public.installer_directory_captures c where c.observed_at=observed) loop observed:=observed+interval '1 microsecond'; end loop;
  insert into public.installer_directory_captures(observed_at,week_start,rows,origin,import_fingerprint) values(observed,w,compact,'browser_import',fingerprint);
  insert into public.installer_directory_weeks(week_start,first_observed_at,last_observed_at,opening_rows,rows,capture_count) values(w,observed,observed,compact,compact,1)
  on conflict(week_start) do update set
   opening_rows=case when d<(installer_directory_weeks.first_observed_at at time zone 'Asia/Bangkok')::date then excluded.opening_rows else installer_directory_weeks.opening_rows end,
   first_observed_at=case when d<(installer_directory_weeks.first_observed_at at time zone 'Asia/Bangkok')::date then excluded.first_observed_at else installer_directory_weeks.first_observed_at end,
   rows=case when d>(installer_directory_weeks.last_observed_at at time zone 'Asia/Bangkok')::date then excluded.rows else installer_directory_weeks.rows end,
   last_observed_at=case when d>(installer_directory_weeks.last_observed_at at time zone 'Asia/Bangkok')::date then excluded.last_observed_at else installer_directory_weeks.last_observed_at end,
   capture_count=installer_directory_weeks.capture_count+1;
  imported:=imported+1;
 end loop;
 return jsonb_build_object('imported',imported,'skipped',skipped);
end;
$$;
revoke all on function public.installer_directory_import_legacy(jsonb) from public,anon,authenticated;
grant execute on function public.installer_directory_import_legacy(jsonb) to service_role;
