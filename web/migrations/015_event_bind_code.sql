-- 現場綁定碼：訪客需「姓名＋綁定碼」才能綁定手機；僅主辦可讀／更換。
alter table match_events
  add column if not exists bind_code text;
