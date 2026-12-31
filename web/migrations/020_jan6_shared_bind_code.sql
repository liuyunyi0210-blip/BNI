-- 僅 2027-01-06 場次改為全場共用綁定碼「咖啡」。
-- 其他日期的場次不改。
update match_events
set bind_code = '咖啡'
where event_date = date '2027-01-06';
