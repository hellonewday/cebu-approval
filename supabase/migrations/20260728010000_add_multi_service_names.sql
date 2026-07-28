alter table public.pull_requests
add column if not exists service_names jsonb not null default '[]'::jsonb;

do $$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'pull_requests'
      and column_name = 'service_name'
  ) then
    update public.pull_requests
    set service_names = jsonb_build_array(service_name)
    where jsonb_typeof(service_names) = 'array'
      and jsonb_array_length(service_names) = 0
      and service_name is not null
      and btrim(service_name) <> '';

    alter table public.pull_requests
    alter column service_name drop not null;
  end if;
end;
$$;

alter table public.pull_requests
drop constraint if exists service_names_required_array_check;

alter table public.pull_requests
add constraint service_names_required_array_check
check (
  jsonb_typeof(service_names) = 'array'
  and jsonb_array_length(service_names) > 0
);
