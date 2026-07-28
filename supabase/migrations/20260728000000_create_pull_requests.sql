create extension if not exists pgcrypto;

create or replace function public.is_required_ticket_number_array(value jsonb)
returns boolean
language sql
immutable
as $$
  select case
    when jsonb_typeof(value) <> 'array' then false
    when jsonb_array_length(value) = 0 then false
    else not exists (
      select 1
      from jsonb_array_elements(value) as ticket(value)
      where jsonb_typeof(ticket.value) <> 'number'
        or (ticket.value #>> '{}') !~ '^[1-9][0-9]*$'
    )
  end;
$$;

create table if not exists public.pull_requests (
  id uuid primary key default gen_random_uuid(),
  author_name text not null,
  service_name text not null,
  pull_request_urls jsonb not null default '[]'::jsonb,
  description text not null,
  ticket_references jsonb not null,
  is_urgent boolean not null default false,
  status text not null default 'Reviewing',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pull_requests_status_check check (status in ('Reviewing', 'Approved', 'Release')),
  constraint pull_request_urls_array_check check (jsonb_typeof(pull_request_urls) = 'array'),
  constraint ticket_references_required_numbers_check check (
    public.is_required_ticket_number_array(ticket_references)
  )
);

create index if not exists pull_requests_status_created_at_idx
  on public.pull_requests (status, created_at desc);

create index if not exists pull_requests_is_urgent_idx
  on public.pull_requests (is_urgent)
  where is_urgent = true;

create or replace function public.set_pull_requests_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_pull_requests_updated_at on public.pull_requests;

create trigger set_pull_requests_updated_at
before update on public.pull_requests
for each row
execute function public.set_pull_requests_updated_at();

create or replace function public.enforce_pull_request_status_transition()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'Reviewing' then
      raise exception 'Pull requests must start in Reviewing status';
    end if;
    return new;
  end if;

  if old.status = new.status then
    return new;
  end if;

  if old.status = 'Reviewing' and new.status = 'Approved' then
    return new;
  end if;

  if old.status = 'Approved' and new.status = 'Release' then
    return new;
  end if;

  raise exception 'Invalid pull request status transition: % to %', old.status, new.status;
end;
$$;

drop trigger if exists enforce_pull_request_status_transition on public.pull_requests;

create trigger enforce_pull_request_status_transition
before insert or update of status on public.pull_requests
for each row
execute function public.enforce_pull_request_status_transition();

create or replace function public.mark_pull_requests_released(request_ids uuid[])
returns setof public.pull_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_count integer;
  approved_count integer;
begin
  requested_count := coalesce(array_length(request_ids, 1), 0);

  if requested_count = 0 then
    raise exception 'No pull requests were provided';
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
  set status = 'Release'
  where id = any(request_ids)
    and status = 'Approved';

  return query
  select *
  from public.pull_requests
  where id = any(request_ids)
  order by created_at asc;
end;
$$;
