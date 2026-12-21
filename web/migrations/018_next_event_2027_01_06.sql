-- 下一場活動改為 2027-01-06。
-- 今日已是 2026-12-21，1/6 指下一個 1 月 6 日，不是已過的 2026-01-06。
-- 只關掉仍開啟的預設場次 2026-12-13，再另開 1 月 6 日。
-- 主辦若已手動開過其他日期，這裡不覆蓋。
update match_events
set status = 'closed',
    closed_at = coalesce(closed_at, now())
where status = 'open'
  and event_date = date '2026-12-13';

insert into match_events (title, event_date, status)
select '1月6日場次', date '2027-01-06', 'open'
where not exists (
  select 1 from match_events where status = 'open'
);
