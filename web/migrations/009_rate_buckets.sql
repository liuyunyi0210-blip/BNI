create table if not exists rate_buckets (
  bucket_key text primary key,
  hit_count int not null default 0,
  window_start_ms bigint not null default 0,
  fail_count int not null default 0,
  locked_until_ms bigint not null default 0,
  touched_at_ms bigint not null default 0
);

create index if not exists rate_buckets_touched_idx on rate_buckets (touched_at_ms);
