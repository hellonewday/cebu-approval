alter table public.pull_requests
add column if not exists approved_at timestamptz,
add column if not exists released_at timestamptz,
add column if not exists release_workstreams jsonb not null default '[]'::jsonb;

update public.pull_requests
set approved_at = updated_at
where status in ('Approved', 'Release')
  and approved_at is null;

update public.pull_requests
set released_at = updated_at
where status = 'Release'
  and released_at is null;

alter table public.pull_requests
drop constraint if exists release_workstreams_array_check;

alter table public.pull_requests
add constraint release_workstreams_array_check
check (jsonb_typeof(release_workstreams) = 'array');

create index if not exists pull_requests_created_at_idx
  on public.pull_requests (created_at desc);

create index if not exists pull_requests_approved_at_idx
  on public.pull_requests (approved_at desc)
  where approved_at is not null;

create index if not exists pull_requests_released_at_idx
  on public.pull_requests (released_at desc)
  where released_at is not null;

create or replace function public.enforce_pull_request_status_transition()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'Reviewing' then
      raise exception 'Pull requests must start in Reviewing status';
    end if;

    new.approved_at = null;
    new.released_at = null;
    new.release_workstreams = coalesce(new.release_workstreams, '[]'::jsonb);
    return new;
  end if;

  if old.status = new.status then
    return new;
  end if;

  if old.status = 'Reviewing' and new.status = 'Approved' then
    new.approved_at = coalesce(new.approved_at, now());
    return new;
  end if;

  if old.status = 'Approved' and new.status = 'Release' then
    new.approved_at = coalesce(new.approved_at, old.approved_at, now());
    new.released_at = coalesce(new.released_at, now());
    return new;
  end if;

  raise exception 'Invalid pull request status transition: % to %', old.status, new.status;
end;
$$;

drop function if exists public.mark_pull_requests_released(uuid[]);

create or replace function public.mark_pull_requests_released(
  request_ids uuid[],
  selected_workstreams text[]
)
returns setof public.pull_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_count integer;
  approved_count integer;
  normalized_workstreams text[];
begin
  requested_count := coalesce(array_length(request_ids, 1), 0);

  if requested_count = 0 then
    raise exception 'No pull requests were provided';
  end if;

  select array_agg(distinct btrim(workstream.value))
    into normalized_workstreams
  from unnest(coalesce(selected_workstreams, array[]::text[])) as workstream(value)
  where btrim(workstream.value) <> '';

  if coalesce(array_length(normalized_workstreams, 1), 0) = 0 then
    raise exception 'At least one release workstream is required';
  end if;

  select count(*)
    into approved_count
  from public.pull_requests
  where id = any(request_ids)
    and status = 'Approved';

  if approved_count <> requested_count then
    raise exception 'Only approved pull requests can be released';
  end if;

  update public.pull_requests
  set
    status = 'Release',
    release_workstreams = to_jsonb(normalized_workstreams),
    released_at = now()
  where id = any(request_ids)
    and status = 'Approved';

  return query
  select *
  from public.pull_requests
  where id = any(request_ids)
  order by created_at asc;
end;
$$;
