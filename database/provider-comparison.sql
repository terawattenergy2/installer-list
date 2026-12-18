create table public.installer_directory_source_versions (
 source text not null check(source in ('PEA','MEA')),
 kind text not null check(kind in ('previous','baseline')),
 observed_at timestamptz not null,
 rows jsonb not null check(jsonb_typeof(rows)='array'),
 primary key(source,kind)
);
alter table public.installer_directory_source_versions enable row level security;
revoke all on public.installer_directory_source_versions from anon,authenticated;
grant all on public.installer_directory_source_versions to service_role;

create function public.installer_directory_archive_previous() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 insert into public.installer_directory_source_versions(source,kind,observed_at,rows) values(old.source,'previous',old.observed_at,old.rows)
 on conflict(source,kind) do update set observed_at=excluded.observed_at,rows=excluded.rows;
 return new;
end;
$$;
revoke all on function public.installer_directory_archive_previous() from public,anon,authenticated;
grant execute on function public.installer_directory_archive_previous() to service_role;
create trigger installer_directory_archive_previous after update on public.installer_directory_sources
 for each row when(new.observed_at>old.observed_at) execute function public.installer_directory_archive_previous();

create function public.installer_directory_comparison_input(p_base text default 'previous') returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('base',p_base,
 'current',coalesce((select jsonb_object_agg(source,jsonb_build_object('observedAt',observed_at,'rows',rows)) from public.installer_directory_sources),'{}'::jsonb),
 'previous',coalesce((select jsonb_object_agg(source,jsonb_build_object('observedAt',observed_at,'rows',rows)) from public.installer_directory_source_versions where kind=p_base and p_base in ('previous','baseline')),'{}'::jsonb));
$$;
revoke all on function public.installer_directory_comparison_input(text) from public,anon,authenticated;
grant execute on function public.installer_directory_comparison_input(text) to service_role;
