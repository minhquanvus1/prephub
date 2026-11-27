-- Listening sections can carry a script that the browser reads aloud when there is no recorded audio file.
alter table sections add column audio_script text;

-- Writing and Speaking practice tasks (free-text answers, scored by AI or by a quick rule-based check).
create table practice_tasks (
    id               bigserial primary key,
    slug             varchar(150) not null unique,
    skill            varchar(20)  not null,          -- WRITING | SPEAKING
    part             varchar(30)  not null,          -- "Task 1", "Task 2", "Part 2"
    title            varchar(255) not null,
    description      text,
    prompt           jsonb        not null,          -- {kind, text, chart?, bullets?, finale?, followUps?, prepSeconds?, speakSeconds?}
    model_answer     text,
    min_words        int          not null default 0,
    duration_minutes int          not null,
    created_at       timestamptz  not null default now()
);
create index idx_practice_tasks_skill on practice_tasks (skill, created_at desc);

create table task_submissions (
    id             bigserial primary key,
    user_id        bigint       not null references users (id) on delete cascade,
    task_id        bigint       not null references practice_tasks (id) on delete cascade,
    answer_text    text         not null,
    word_count     int          not null,
    seconds_spent  int          not null,
    band           numeric(2, 1),
    ai_scored      boolean      not null default false,
    feedback       jsonb        not null,
    created_at     timestamptz  not null default now()
);
create index idx_task_submissions_user on task_submissions (user_id, created_at desc);
