-- 現場場次：前台自動帶入目前開啟的一場；之後由主辦再開新場。
create table if not exists match_events (
  id bigserial primary key,
  title text not null,
  event_date date not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create unique index if not exists match_events_one_open_uidx
  on match_events ((status))
  where status = 'open';

create index if not exists match_events_date_idx
  on match_events (event_date desc, id desc);

alter table match_sessions
  add column if not exists event_id bigint references match_events (id);

create index if not exists match_sessions_event_idx
  on match_sessions (event_id, created_at desc);

insert into match_events (title, event_date, status)
select '12月13日場次', date '2026-12-13', 'open'
where not exists (
  select 1 from match_events where event_date = date '2026-12-13'
);

update match_sessions s
set event_id = e.id
from match_events e
where e.status = 'open'
  and s.event_id is null;
