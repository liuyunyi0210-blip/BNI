alter table members
  add column if not exists self_edit_token text not null default '';

update members
set self_edit_token =
  md5(random()::text || id::text || clock_timestamp()::text)
  || md5(clock_timestamp()::text || random()::text || id::text)
where self_edit_token = '';

create unique index if not exists members_self_edit_token_uidx
  on members (self_edit_token)
  where self_edit_token <> '';
