-- 每位出席者的場次回饋 token（結果碼私密參數；不透過公開 GET 回傳）
alter table match_sessions
  add column if not exists tokens_json jsonb not null default '{}'::jsonb;
