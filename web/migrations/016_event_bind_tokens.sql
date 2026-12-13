-- 每人一組現場綁定碼（綁在開啟場次＋已報到姓名），避免全場共用一組碼被冒用。
create table if not exists event_bind_tokens (
  event_id bigint not null references match_events (id) on delete cascade,
  name_key text not null,
  display_name text not null,
  code text not null,
  created_at timestamptz not null default now(),
  primary key (event_id, name_key)
);

create unique index if not exists event_bind_tokens_code_uidx
  on event_bind_tokens (event_id, code);
