alter table public.pull_requests
add column if not exists ticket_workstreams jsonb not null default '[]'::jsonb;

update public.pull_requests
set ticket_workstreams = (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'ticket_reference',
        (ticket.value #>> '{}')::integer,
        'workstream',
        ''
      )
    ),
    '[]'::jsonb
  )
  from jsonb_array_elements(ticket_references) as ticket(value)
)
where jsonb_typeof(ticket_workstreams) = 'array'
  and jsonb_array_length(ticket_workstreams) = 0
  and jsonb_typeof(ticket_references) = 'array';

alter table public.pull_requests
drop constraint if exists ticket_workstreams_array_check;

alter table public.pull_requests
add constraint ticket_workstreams_array_check
check (jsonb_typeof(ticket_workstreams) = 'array');
