-- Learner reviews: one rating (1-5) + optional comment per learner per test or task. Editable.
create table reviews (
    id          bigserial primary key,
    target_type varchar(10)  not null,            -- EXAM | TASK
    target_id   bigint       not null,
    user_id     bigint       not null references users (id) on delete cascade,
    rating      smallint     not null check (rating between 1 and 5),
    comment     varchar(1000),
    created_at  timestamptz  not null default now(),
    updated_at  timestamptz  not null default now(),
    unique (target_type, target_id, user_id)
);
create index idx_reviews_target on reviews (target_type, target_id, updated_at desc);

-- Denormalised so test cards can show stars without an extra query.
alter table exams add column rating_avg numeric(3, 2) not null default 0;
alter table exams add column rating_count int not null default 0;
