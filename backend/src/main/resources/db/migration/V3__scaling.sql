-- ShedLock: one row per scheduled job, so only one pod runs it at a time.
create table shedlock (
    name       varchar(64)  not null primary key,
    lock_until timestamptz  not null,
    locked_at  timestamptz  not null,
    locked_by  varchar(255) not null
);

-- History filtered by exam, and future per-exam analytics.
create index idx_attempts_user_exam on attempts (user_id, exam_id, started_at desc);

-- Only open attempts matter to the expiry job; a partial index stays small as history grows.
drop index if exists idx_attempts_open;
create index idx_attempts_open on attempts (expires_at) where status = 'IN_PROGRESS';
