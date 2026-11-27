-- Learner success stories. Written by learners themselves, published only after an admin approves them.
create table testimonials (
    id          bigserial primary key,
    user_id     bigint       not null references users (id) on delete cascade,
    exam_type   varchar(10)  not null,          -- IELTS | TOEIC
    score       numeric(4, 1),                  -- band (IELTS) or score (TOEIC), self-reported
    quote       varchar(600) not null,
    status      varchar(10)  not null default 'PENDING',  -- PENDING | APPROVED | REJECTED
    created_at  timestamptz  not null default now(),
    reviewed_at timestamptz
);
create index idx_testimonials_status on testimonials (status, created_at desc);
