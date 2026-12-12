-- 有填表報名的人才進媒合。預載名單預設未報名。
alter table members add column if not exists registered boolean not null default false;

update members m
set registered = true
where exists (
  select 1 from member_submissions s
  where s.status in ('pending', 'approved')
    and lower(s.name) = lower(m.name)
    and lower(s.chapter) = lower(m.chapter)
);

update members
set registered = true
where notes in ('由訪客申請核准', '由訪客申請更新');
