-- 回饋類型新增「約 121」程度分（0–5）。
alter table match_feedback drop constraint if exists match_feedback_kind_check;

alter table match_feedback
  add constraint match_feedback_kind_check
  check (kind in ('network', 'business', 'meet121'));
