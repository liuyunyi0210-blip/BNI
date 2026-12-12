-- 引薦改成可填數量；每位回報人各自一列，統計時同一對以較大數量為準。
alter table match_feedback
  add column if not exists qty integer not null default 1;

alter table match_feedback
  drop constraint if exists match_feedback_session_id_round_giver_receiver_kind_key;

create unique index if not exists match_feedback_reporter_edge_uidx
  on match_feedback (session_id, reporter, round, giver, receiver, kind);
