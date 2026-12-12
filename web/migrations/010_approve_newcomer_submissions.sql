-- 原本沒有正式資料的待審，直接寫入名單並標成已核准。
-- 已在名單上的人若有待審更新，仍留著給主辦核准。
create temporary table if not exists _auto_approve_newcomers (id bigint primary key);

insert into _auto_approve_newcomers (id)
select s.id
from member_submissions s
where s.status = 'pending'
  and not exists (
    select 1 from members m
    where m.active = true
      and lower(m.name) = lower(s.name)
      and lower(m.chapter) = lower(s.chapter)
  )
on conflict (id) do nothing;

insert into members (name, chapter, role, company, industry, chain, have, want, phone, email, notes, active)
select s.name, s.chapter, s.role, s.company, s.industry, s.chain, s.have, s.want,
       '', '', '由訪客申請核准', true
from member_submissions s
join _auto_approve_newcomers n on n.id = s.id
where not exists (
  select 1 from members m
  where m.active = true
    and lower(m.name) = lower(s.name)
    and lower(m.chapter) = lower(s.chapter)
);

update member_submissions s
set status = 'approved', reviewed_at = now()
from _auto_approve_newcomers n
where s.id = n.id and s.status = 'pending';

drop table if exists _auto_approve_newcomers;
