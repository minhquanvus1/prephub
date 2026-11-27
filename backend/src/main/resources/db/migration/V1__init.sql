create table users (
    id            bigserial primary key,
    email         varchar(255) not null unique,
    password_hash varchar(100) not null,
    display_name  varchar(100) not null,
    role          varchar(20)  not null,
    created_at    timestamptz  not null default now()
);

create table exams (
    id               bigserial primary key,
    slug             varchar(150) not null unique,
    title            varchar(255) not null,
    exam_type        varchar(20)  not null,
    skill            varchar(20)  not null,
    duration_minutes int          not null,
    description      text,
    status           varchar(20)  not null,
    question_count   int          not null default 0,
    attempt_count    int          not null default 0,
    created_at       timestamptz  not null default now()
);
create index idx_exams_filter on exams (status, exam_type, skill);

create table exam_tags (
    exam_id bigint      not null references exams (id) on delete cascade,
    tag     varchar(50) not null,
    primary key (exam_id, tag)
);

create table sections (
    id           bigserial primary key,
    exam_id      bigint       not null references exams (id) on delete cascade,
    position     int          not null,
    title        varchar(255) not null,
    instructions text,
    passage_html text,
    audio_key    varchar(500)
);
create index idx_sections_exam on sections (exam_id);

create table question_groups (
    id                  bigserial primary key,
    section_id          bigint not null references sections (id) on delete cascade,
    position            int    not null,
    instructions        text,
    shared_content_html text
);
create index idx_groups_section on question_groups (section_id);

create table questions (
    id               bigserial primary key,
    group_id         bigint      not null references question_groups (id) on delete cascade,
    number           int         not null,
    type             varchar(20) not null,
    prompt_html      text,
    options          jsonb       not null default '[]',
    -- always a JSON array of strings: ["B"], ["A","C"], or accepted fill-in answers ["blue","the blue one"]
    correct_answer   jsonb       not null,
    explanation_html text
);
create index idx_questions_group on questions (group_id);

create table attempts (
    id                 bigserial primary key,
    user_id            bigint      not null references users (id),
    exam_id            bigint      not null references exams (id),
    mode               varchar(20) not null,
    status             varchar(20) not null,
    started_at         timestamptz not null,
    expires_at         timestamptz,
    submitted_at       timestamptz,
    time_spent_seconds int,
    correct_count      int,
    total_count        int,
    scaled_score       numeric(6, 1)
);
create index idx_attempts_user on attempts (user_id, started_at desc);
create index idx_attempts_open on attempts (status, expires_at);

create table attempt_sections (
    attempt_id bigint not null references attempts (id) on delete cascade,
    section_id bigint not null,
    primary key (attempt_id, section_id)
);

create table attempt_answers (
    attempt_id  bigint      not null references attempts (id) on delete cascade,
    question_id bigint      not null references questions (id),
    answer      jsonb       not null default '[]',
    flagged     boolean     not null default false,
    is_correct  boolean,
    updated_at  timestamptz not null default now(),
    primary key (attempt_id, question_id)
);

create table score_scales (
    id        bigserial primary key,
    exam_type varchar(20)   not null,
    skill     varchar(20)   not null,
    raw_min   int           not null,
    raw_max   int           not null,
    scaled    numeric(6, 1) not null
);
create index idx_scales on score_scales (exam_type, skill);
