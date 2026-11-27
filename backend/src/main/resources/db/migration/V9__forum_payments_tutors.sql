-- ---------------------------------------------------------------- forum (moderated)
create table forum_threads (
    id               bigserial primary key,
    user_id          bigint       not null references users (id) on delete cascade,
    category         varchar(30)  not null,
    title            varchar(160) not null,
    body             text         not null,
    status           varchar(10)  not null default 'PENDING',   -- PENDING | APPROVED | REJECTED
    auto_verdict     varchar(20),                               -- ON_TOPIC | LIKELY_OFF_TOPIC | SPAM (filter's opinion for the moderator)
    reply_count      int          not null default 0,
    last_activity_at timestamptz  not null default now(),
    created_at       timestamptz  not null default now()
);
create index idx_forum_threads_list on forum_threads (status, category, last_activity_at desc);

create table forum_replies (
    id           bigserial primary key,
    thread_id    bigint      not null references forum_threads (id) on delete cascade,
    user_id      bigint      not null references users (id) on delete cascade,
    body         text        not null,
    status       varchar(10) not null default 'PENDING',
    auto_verdict varchar(20),
    created_at   timestamptz not null default now()
);
create index idx_forum_replies_thread on forum_replies (thread_id, status, created_at);
create index idx_forum_pending on forum_replies (status, created_at);

-- ---------------------------------------------------------------- premium & payments (bank transfer / VietQR)
alter table users add column premium_until timestamptz;
alter table users add column tutor_credits int not null default 0;

create table orders (
    id         bigserial primary key,
    code       varchar(20)  not null unique,   -- put in the transfer note, matched by the bank webhook
    user_id    bigint       not null references users (id) on delete cascade,
    plan       varchar(30)  not null,
    amount     bigint       not null,          -- VND
    status     varchar(10)  not null default 'PENDING',  -- PENDING | PAID | EXPIRED
    created_at timestamptz  not null default now(),
    paid_at    timestamptz,
    bank_ref   varchar(100)
);
create index idx_orders_user on orders (user_id, created_at desc);

-- Every bank notification is stored once (idempotency: the bank may send the same one twice).
create table payment_events (
    provider_id varchar(100) primary key,
    payload     text         not null,
    received_at timestamptz  not null default now()
);

-- ---------------------------------------------------------------- human tutor reviews
create table tutor_reviews (
    id            bigserial primary key,
    submission_id bigint      not null unique references task_submissions (id) on delete cascade,
    learner_id    bigint      not null references users (id) on delete cascade,
    tutor_id      bigint      references users (id) on delete set null,
    status        varchar(12) not null default 'REQUESTED',  -- REQUESTED | IN_PROGRESS | DONE
    band          numeric(2, 1),
    criteria      text,                                      -- JSON [{name, band, comment}]
    comments      text,
    created_at    timestamptz not null default now(),
    claimed_at    timestamptz,
    completed_at  timestamptz
);
create index idx_tutor_reviews_status on tutor_reviews (status, created_at);
