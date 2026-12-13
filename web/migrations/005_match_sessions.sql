-- 現場媒合場次與引薦自動同步（不依賴回饋碼掃碼）
create table if not exists match_sessions (
  id text primary key,
  title text not null default '',
  group_size int not null default 4,
  rounds int not null default 3,
  modes_json jsonb not null default '[]'::jsonb,
  plan_json jsonb not null default '{}'::jsonb,
  roster_json jsonb not null default '[]'::jsonb,
  tokens_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists match_feedback (
  id bigserial primary key,
  session_id text not null references match_sessions (id) on delete cascade,
  reporter text not null default '',
  round int not null,
  giver text not null,
  receiver text not null,
  kind text not null check (kind in ('network', 'business', 'meet121')),
  created_at timestamptz not null default now(),
  unique (session_id, round, giver, receiver, kind)
);

create index if not exists match_feedback_session_idx
  on match_feedback (session_id, created_at desc);

create index if not exists match_feedback_reporter_idx
  on match_feedback (session_id, reporter);
