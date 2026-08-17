alter table public.pull_requests
add column if not exists pull_request_items jsonb not null default '[]'::jsonb;

update public.pull_requests
set pull_request_items = (
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'url',
        url_item.value #>> '{}',
        'ticket_reference',
        coalesce(
          (ticket_item.value ->> 'ticket_reference')::integer,
          (ticket_reference_item.value #>> '{}')::integer
        ),
        'workstream',
        coalesce(ticket_item.value ->> 'workstream', '')
      )
      order by url_item.ordinality
    ),
    '[]'::jsonb
  )
  from jsonb_array_elements(pull_request_urls) with ordinality as url_item(value, ordinality)
  left join jsonb_array_elements(ticket_workstreams) with ordinality as ticket_item(value, ordinality)
    on ticket_item.ordinality = url_item.ordinality
  left join jsonb_array_elements(ticket_references) with ordinality as ticket_reference_item(value, ordinality)
    on ticket_reference_item.ordinality = url_item.ordinality
)
where jsonb_typeof(pull_request_items) = 'array'
  and jsonb_array_length(pull_request_items) = 0
  and jsonb_typeof(pull_request_urls) = 'array';

alter table public.pull_requests
drop constraint if exists pull_request_items_array_check;

alter table public.pull_requests
add constraint pull_request_items_array_check
check (jsonb_typeof(pull_request_items) = 'array');
