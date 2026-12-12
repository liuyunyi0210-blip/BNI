-- 結果碼改放一次性 claim；長期 sync token 只存在伺服器，兌換後才下發到會員裝置
alter table match_sessions
  add column if not exists claims_json jsonb not null default '{}'::jsonb;
