-- 現場報到與網路已報名分開，綁在場次上。換開新場次不會沿用上一場的報到。
create table if not exists event_checkins (
  event_id bigint not null references match_events (id) on delete cascade,
  name_key text not null,
  chapter_key text not null,
  checked_in_at timestamptz not null default now(),
  primary key (event_id, name_key, chapter_key)
);

create index if not exists event_checkins_event_idx
  on event_checkins (event_id, checked_in_at desc);
